import { prisma } from '../lib/prisma.js';

// Base PostgreSQL advisory transaction lock key for atomic per-tournament market activation
const TOURNAMENT_MARKET_LOCK_BASE = 840000;

export const MIN_MARKET_DURATION_SECONDS = 5;
export const MAX_MARKET_DURATION_SECONDS = 365 * 24 * 60 * 60; // 365 days
export const REMINDER_LEAD_TIME_SECONDS = 15 * 60; // 15 minutes
export const REMINDER_LEAD_TIME_MS = REMINDER_LEAD_TIME_SECONDS * 1000;

export const MARKET_ACTOR_SELECT = {
	id: true,
	firstName: true,
	lastName: true,
	role: true,
	campus: true,
	intraLogin: true,
	avatarUrl: true,
};

export const MARKET_TOURNAMENT_SELECT = {
	id: true,
	name: true,
	campus: true,
	format: true,
	status: true,
	bdsId: true,
};

function getTournamentMarketLockKey(tournamentId) {
	let hash = 0;
	const str = String(tournamentId || '');
	for (let i = 0; i < str.length; i += 1) {
		hash = (hash * 31 + str.charCodeAt(i)) | 0;
	}
	return TOURNAMENT_MARKET_LOCK_BASE + Math.abs(hash % 1000000);
}

/**
 * Returns all distinct user IDs participating in a tournament (both PLAYER and CAPTAIN members).
 * Because TeamMember has @@unique([tournamentId, userId]) and we also apply distinct,
 * captains and players each appear at most once.
 */
export async function getTournamentParticipantUserIds(db, tournamentId) {
	const members = await db.teamMember.findMany({
		where: { tournamentId },
		select: { userId: true },
		distinct: ['userId'],
	});
	return members.map((m) => m.userId);
}

/**
 * Authoritatively closes any OPEN market sessions whose closesAt <= now.
 * Scoped to a specific tournament when `tournamentId` is provided.
 */
export async function syncExpiredMarketSessions(db = prisma, now = new Date(), tournamentId = null) {
	const where = {
		status: 'OPEN',
		closesAt: { lte: now },
		...(tournamentId ? { tournamentId } : {}),
	};

	const expired = await db.marketSession.findMany({
		where,
		select: {
			id: true,
			closesAt: true,
		},
	});

	if (expired.length === 0) return 0;

	for (const session of expired) {
		await db.marketSession.update({
			where: { id: session.id },
			data: {
				status: 'CLOSED',
				closedAt: session.closesAt,
			},
		});
	}

	return expired.length;
}

export function formatMarketSession(session, now = new Date()) {
	if (!session) return null;
	const nowMs = now.getTime();
	const closesAtMs = new Date(session.closesAt).getTime();
	const isEffectivelyOpen = session.status === 'OPEN' && closesAtMs > nowMs;
	const remainingMs = isEffectivelyOpen ? Math.max(0, closesAtMs - nowMs) : 0;

	return {
		id: session.id,
		tournamentId: session.tournamentId,
		tournament: session.tournament
			? {
					id: session.tournament.id,
					name: session.tournament.name,
					campus: session.tournament.campus,
					format: session.tournament.format,
					status: session.tournament.status,
				}
			: null,
		status: isEffectivelyOpen ? 'OPEN' : 'CLOSED',
		durationSeconds: session.durationSeconds,
		activatedAt: session.activatedAt,
		closesAt: session.closesAt,
		closedAt: isEffectivelyOpen ? null : session.closedAt || session.closesAt,
		reminder15SentAt: session.reminder15SentAt || null,
		remainingSeconds: Math.ceil(remainingMs / 1000),
		activatedBy: session.activatedBy || null,
	};
}

/**
 * Retrieves the currently active OPEN market session for a specific tournament
 * (auto-closing expired ones first).
 */
export async function getActiveMarketSession(tournamentId, db = prisma) {
	const now = new Date();
	await syncExpiredMarketSessions(db, now, tournamentId);

	const active = await db.marketSession.findFirst({
		where: {
			tournamentId,
			status: 'OPEN',
			closesAt: { gt: now },
		},
		orderBy: { activatedAt: 'desc' },
		include: {
			activatedBy: { select: MARKET_ACTOR_SELECT },
			tournament: { select: MARKET_TOURNAMENT_SELECT },
		},
	});

	return {
		now,
		active: active ? formatMarketSession(active, now) : null,
	};
}

/**
 * Atomically activates a new market session for a specific `tournamentId`,
 * guarded by a per-tournament PostgreSQL transaction advisory lock so concurrent
 * requests for the same tournament cannot create duplicate active sessions,
 * while other tournaments remain completely unaffected.
 *
 * Also persists one MARKET_OPENED notification per eligible participant (players & captains).
 *
 * Short-duration rule: if durationSeconds <= 15 minutes (900s), there is no distinct
 * "15 minutes before closing" point in the future, so reminder15SentAt is marked immediately
 * to avoid sending a redundant or post-close reminder.
 */
export async function activateMarketSessionAtomic({
	tournamentId,
	tournamentName,
	durationSeconds,
	activatedById,
}) {
	const lockKey = getTournamentMarketLockKey(tournamentId);

	return prisma.$transaction(async (tx) => {
		await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;

		const now = new Date();
		await syncExpiredMarketSessions(tx, now, tournamentId);

		const existingActive = await tx.marketSession.findFirst({
			where: {
				tournamentId,
				status: 'OPEN',
				closesAt: { gt: now },
			},
			orderBy: { activatedAt: 'desc' },
			include: {
				activatedBy: { select: MARKET_ACTOR_SELECT },
				tournament: { select: MARKET_TOURNAMENT_SELECT },
			},
		});

		if (existingActive) {
			return {
				conflict: true,
				now,
				market: formatMarketSession(existingActive, now),
				notificationsCreated: 0,
			};
		}

		const activatedAt = new Date();
		const closesAt = new Date(activatedAt.getTime() + durationSeconds * 1000);
		const skipShortReminder = durationSeconds <= REMINDER_LEAD_TIME_SECONDS;

		const created = await tx.marketSession.create({
			data: {
				tournamentId,
				status: 'OPEN',
				durationSeconds,
				activatedAt,
				closesAt,
				closedAt: null,
				reminder15SentAt: skipShortReminder ? activatedAt : null,
				activatedById,
			},
			include: {
				activatedBy: { select: MARKET_ACTOR_SELECT },
				tournament: { select: MARKET_TOURNAMENT_SELECT },
			},
		});

		const participantUserIds = await getTournamentParticipantUserIds(tx, tournamentId);
		let notificationsCreated = 0;

		if (participantUserIds.length > 0) {
			const resolvedName = tournamentName || created.tournament?.name || 'the tournament';
			const createdNotifs = await tx.notification.createMany({
				data: participantUserIds.map((userId) => ({
					type: 'MARKET_OPENED',
					title: 'Market Opened!',
					message: `The market for ${resolvedName} is now OPEN. You can participate while the market is active.`,
					userId,
					tournamentId,
					marketSessionId: created.id,
				})),
				skipDuplicates: true,
			});
			notificationsCreated = createdNotifs.count;
		}

		return {
			conflict: false,
			now: activatedAt,
			market: formatMarketSession(created, activatedAt),
			notificationsCreated,
		};
	});
}

/**
 * Single scheduler tick (safe to call from interval, startup, or multi-instance workers):
 * 1. Closes any OPEN market sessions whose closesAt <= now.
 * 2. Finds OPEN market sessions whose closesAt is within 15 minutes (and still > now)
 *    with reminder15SentAt === null, atomically claims each session, and persists
 *    one MARKET_CLOSING_SOON notification per distinct tournament participant.
 */
export async function processMarketSchedulerTick(now = new Date()) {
	const closedCount = await syncExpiredMarketSessions(prisma, now, null);

	const reminderThreshold = new Date(now.getTime() + REMINDER_LEAD_TIME_MS);
	const dueSessions = await prisma.marketSession.findMany({
		where: {
			status: 'OPEN',
			reminder15SentAt: null,
			closesAt: {
				gt: now,
				lte: reminderThreshold,
			},
		},
		include: {
			tournament: {
				select: {
					id: true,
					name: true,
				},
			},
		},
	});

	let remindersSentCount = 0;
	let notificationsCreated = 0;

	for (const session of dueSessions) {
		const outcome = await prisma.$transaction(async (tx) => {
			// Atomic claim prevents duplicate reminders across restarts or multiple backend instances
			const claimed = await tx.marketSession.updateMany({
				where: {
					id: session.id,
					status: 'OPEN',
					reminder15SentAt: null,
					closesAt: { gt: now },
				},
				data: {
					reminder15SentAt: now,
				},
			});

			if (claimed.count !== 1) {
				return { claimed: false, count: 0 };
			}

			const participantUserIds = await getTournamentParticipantUserIds(tx, session.tournamentId);
			if (participantUserIds.length === 0) {
				return { claimed: true, count: 0 };
			}

			const tournamentName = session.tournament?.name || 'the tournament';
			const created = await tx.notification.createMany({
				data: participantUserIds.map((userId) => ({
					type: 'MARKET_CLOSING_SOON',
					title: 'Market Closing Soon!',
					message: `The market for ${tournamentName} will close in 15 minutes. Make sure to complete your activities before it closes.`,
					userId,
					tournamentId: session.tournamentId,
					marketSessionId: session.id,
				})),
				skipDuplicates: true,
			});

			return { claimed: true, count: created.count };
		});

		if (outcome.claimed) {
			remindersSentCount += 1;
			notificationsCreated += outcome.count;
		}
	}

	return {
		closedCount,
		remindersSentCount,
		notificationsCreated,
	};
}

let schedulerInterval = null;
let tickInFlight = false;

export function startMarketScheduler(intervalMs = 15000) {
	if (schedulerInterval) return schedulerInterval;

	const runSafeTick = async () => {
		if (tickInFlight) return;
		tickInFlight = true;
		try {
			await processMarketSchedulerTick(new Date());
		} catch (error) {
			console.error('MARKET SCHEDULER TICK ERROR:', error?.message || error);
		} finally {
			tickInFlight = false;
		}
	};

	// Execute once immediately on startup (handles sessions that crossed the threshold during downtime)
	runSafeTick();

	schedulerInterval = setInterval(runSafeTick, intervalMs);
	if (typeof schedulerInterval.unref === 'function') {
		schedulerInterval.unref();
	}

	return schedulerInterval;
}
