import { prisma } from '../lib/prisma.js';
import {
	activateMarketSessionAtomic,
	formatMarketSession,
	getActiveMarketSession,
	MARKET_ACTOR_SELECT,
	MARKET_TOURNAMENT_SELECT,
	MAX_MARKET_DURATION_SECONDS,
	MIN_MARKET_DURATION_SECONDS,
} from '../services/marketSessionService.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateUuid(value) {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return UUID_REGEX.test(trimmed) ? trimmed : null;
}

function canManageTournamentMarket(user, tournament) {
	if (!user || !tournament) return false;
	if (user.role === 'SUPER_USER') return true;
	if (user.role === 'BDS') {
		return tournament.bdsId === user.id && tournament.campus === user.campus;
	}
	return false;
}

async function canViewTournamentMarket(user, tournament) {
	if (!user || !tournament) return false;
	if (user.role === 'SUPER_USER') return true;
	if (user.role === 'BDS') {
		return (
			tournament.bdsId === user.id ||
			(Boolean(user.campus) && tournament.campus === user.campus)
		);
	}
	if (user.role === 'PLAYER') {
		// Players and captains can view market status strictly for tournaments they participate in
		const membership = await prisma.teamMember.findFirst({
			where: {
				tournamentId: tournament.id,
				userId: user.id,
			},
			select: { id: true },
		});
		return Boolean(membership);
	}
	return false;
}

function parseDurationSeconds(body = {}) {
	if (body.durationSeconds !== undefined && body.durationSeconds !== null && body.durationSeconds !== '') {
		const num = Number(body.durationSeconds);
		if (!Number.isFinite(num) || !Number.isInteger(num)) {
			return { error: 'Market duration must be a whole number of seconds.' };
		}
		if (num < MIN_MARKET_DURATION_SECONDS) {
			return {
				error: `Market duration must be at least ${MIN_MARKET_DURATION_SECONDS} seconds.`,
			};
		}
		if (num > MAX_MARKET_DURATION_SECONDS) {
			return {
				error: 'Market duration cannot exceed 365 days.',
			};
		}
		return { durationSeconds: num };
	}

	const hasComponents =
		body.days !== undefined ||
		body.hours !== undefined ||
		body.minutes !== undefined ||
		body.seconds !== undefined;

	if (!hasComponents) {
		return { error: 'Market duration is required.' };
	}

	const fields = [
		{ name: 'days', value: body.days ?? 0, multiplier: 86400 },
		{ name: 'hours', value: body.hours ?? 0, multiplier: 3600 },
		{ name: 'minutes', value: body.minutes ?? 0, multiplier: 60 },
		{ name: 'seconds', value: body.seconds ?? 0, multiplier: 1 },
	];

	let total = 0;
	for (const field of fields) {
		const raw = field.value === '' || field.value === null ? 0 : Number(field.value);
		if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) {
			return { error: `${field.name} must be a non-negative whole number.` };
		}
		total += raw * field.multiplier;
	}

	if (total < MIN_MARKET_DURATION_SECONDS) {
		return {
			error: `Market duration must be at least ${MIN_MARKET_DURATION_SECONDS} seconds.`,
		};
	}
	if (total > MAX_MARKET_DURATION_SECONDS) {
		return { error: 'Market duration cannot exceed 365 days.' };
	}

	return { durationSeconds: total };
}

/**
 * GET /api/market?tournamentId=<uuid>
 * Returns the authoritative market status (OPEN or CLOSED), active session, serverNow,
 * and closed session history strictly for the requested tournament.
 * Access: SUPER_USER, authorized BDS, or PLAYER/CAPTAIN participating in that tournament.
 */
export async function getMarketStatus(req, res) {
	try {
		const rawTournamentId = req.params?.tournamentId || req.query?.tournamentId;
		const tournamentId = validateUuid(rawTournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'A valid tournamentId is required.' });
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: MARKET_TOURNAMENT_SELECT,
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		const allowed = await canViewTournamentMarket(req.user, tournament);
		if (!allowed) {
			return res.status(403).json({
				message: 'You are not authorized to view market information for this tournament.',
			});
		}

		const { now, active } = await getActiveMarketSession(tournament.id);

		const recentClosed = await prisma.marketSession.findMany({
			where: { tournamentId: tournament.id, status: 'CLOSED' },
			orderBy: { activatedAt: 'desc' },
			take: 6,
			include: {
				activatedBy: { select: MARKET_ACTOR_SELECT },
				tournament: { select: MARKET_TOURNAMENT_SELECT },
			},
		});

		const history = recentClosed.map((item) => formatMarketSession(item, now));

		return res.status(200).json({
			tournamentId: tournament.id,
			tournament: {
				id: tournament.id,
				name: tournament.name,
				campus: tournament.campus,
				format: tournament.format,
				status: tournament.status,
			},
			canManage: canManageTournamentMarket(req.user, tournament),
			status: active ? 'OPEN' : 'CLOSED',
			serverNow: now.toISOString(),
			market: active,
			lastMarket: !active && history.length > 0 ? history[0] : null,
			history,
		});
	} catch (error) {
		console.error('GET MARKET STATUS ERROR:', error?.message || error);
		return res.status(500).json({ message: 'Failed to retrieve market status.' });
	}
}

/**
 * POST /api/market/activate
 * Opens a tournament-specific market session for a validated duration using the server clock.
 * Body: { tournamentId: uuid, durationSeconds | days/hours/minutes/seconds }
 * Rejects duplicate active sessions for the same tournament with 409 Conflict.
 * Access: SUPER_USER or the tournament's owning campus BDS only.
 */
export async function activateMarket(req, res) {
	try {
		const rawTournamentId = req.params?.tournamentId || req.body?.tournamentId;
		const tournamentId = validateUuid(rawTournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'A valid tournamentId is required.' });
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: MARKET_TOURNAMENT_SELECT,
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageTournamentMarket(req.user, tournament)) {
			return res.status(403).json({
				message: 'You are not authorized to manage the market for this tournament.',
			});
		}

		if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
			return res.status(400).json({
				message: `Cannot open the market when tournament status is ${tournament.status}.`,
			});
		}

		const parsed = parseDurationSeconds(req.body || {});
		if (parsed.error) {
			return res.status(400).json({ message: parsed.error });
		}

		const result = await activateMarketSessionAtomic({
			tournamentId: tournament.id,
			tournamentName: tournament.name,
			durationSeconds: parsed.durationSeconds,
			activatedById: req.user.id,
		});

		if (result.conflict) {
			return res.status(409).json({
				message: `A market session is already OPEN for ${tournament.name}. Wait until it expires before opening a new one.`,
				tournamentId: tournament.id,
				tournament: {
					id: tournament.id,
					name: tournament.name,
					campus: tournament.campus,
					format: tournament.format,
					status: tournament.status,
				},
				status: 'OPEN',
				serverNow: result.now.toISOString(),
				market: result.market,
			});
		}

		return res.status(201).json({
			message: `Market opened for ${tournament.name}.`,
			tournamentId: tournament.id,
			tournament: {
				id: tournament.id,
				name: tournament.name,
				campus: tournament.campus,
				format: tournament.format,
				status: tournament.status,
			},
			status: 'OPEN',
			serverNow: result.now.toISOString(),
			market: result.market,
			notificationsCreated: result.notificationsCreated,
		});
	} catch (error) {
		console.error('ACTIVATE MARKET ERROR:', error?.message || error);
		return res.status(500).json({ message: 'Failed to open tournament market.' });
	}
}
