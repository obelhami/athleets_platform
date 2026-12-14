import { prisma } from '../lib/prisma.js';
import { getActiveMarketSession } from '../services/marketSessionService.js';
import {
	authorizeTeamRosterAction,
	canManageTournamentScope,
	isValidUuid,
} from '../utils/teamAuthorization.js';

const VALID_MARKETS = ['WINTER_MARKET', 'SUMMER_MARKET'];

/**
 * Helper: Checks whether roster changes / invites are currently allowed for a tournament.
 * Allowed only when the tournament is not COMPLETED/CANCELLED AND either:
 *  - tournament.status === 'REGISTRATION', OR
 *  - the tournament has an active, non-expired MarketSession (validated via server time), OR
 *  - legacy ONGOING + activeMarketType window is open and not expired.
 */
async function isRosterWindowOpen(tournament) {
	if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
		return {
			open: false,
			reason: 'Roster changes are closed because this tournament has ended.',
		};
	}

	if (tournament.status === 'REGISTRATION') {
		return { open: true, marketType: null, marketSessionOpen: false };
	}

	const { active: activeMarketSession } = await getActiveMarketSession(tournament.id);
	if (activeMarketSession && activeMarketSession.status === 'OPEN') {
		return {
			open: true,
			marketType: tournament.activeMarketType || null,
			marketSessionOpen: true,
		};
	}

	if (tournament.status === 'ONGOING' && tournament.activeMarketType) {
		if (tournament.marketClosesAt && new Date() > new Date(tournament.marketClosesAt)) {
			return { open: false, reason: 'The transfer market window has expired.' };
		}
		return { open: true, marketType: tournament.activeMarketType, marketSessionOpen: false };
	}

	return {
		open: false,
		reason: 'Roster changes are closed. Wait for the BDS to open the tournament market.',
	};
}

/**
 * PATCH /api/tournaments/:tournamentId/market
 * BDS opens (WINTER_MARKET / SUMMER_MARKET) or closes (null) the transfer market.
 * Body: { marketType: "WINTER_MARKET" | "SUMMER_MARKET" | null, closesAt?: ISOString }
 */
export async function updateTournamentMarket(req, res) {
	try {
		const tournamentId = isValidUuid(req.params.tournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'Invalid tournament ID.' });
		}
		const { marketType, closesAt = null } = req.body || {};

		const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageTournamentScope(req.user, tournament)) {
			return res.status(403).json({ message: 'You can only manage tournaments in your campus.' });
		}

		// Close market
		if (!marketType) {
			const updated = await prisma.$transaction(async (tx) => {
				await tx.teamInvite.updateMany({
					where: { tournamentId, status: 'PENDING', marketType: { not: null } },
					data: { status: 'EXPIRED' },
				});

				return tx.tournament.update({
					where: { id: tournamentId },
					data: {
						activeMarketType: null,
						marketOpenedAt: null,
						marketClosesAt: null,
					},
				});
			});

			return res.status(200).json({ message: 'Transfer market closed.', tournament: updated });
		}

		// Open market
		if (!VALID_MARKETS.includes(marketType)) {
			return res.status(400).json({
				message: `marketType must be one of: ${VALID_MARKETS.join(', ')} or null`,
			});
		}

		if (tournament.status !== 'ONGOING') {
			return res.status(400).json({
				message: 'Transfer markets can only be opened while a tournament is ONGOING.',
			});
		}

		let parsedClosesAt = null;
		if (closesAt) {
			parsedClosesAt = new Date(closesAt);
			if (Number.isNaN(parsedClosesAt.getTime()) || parsedClosesAt <= new Date()) {
				return res.status(400).json({ message: 'closesAt must be a valid future date.' });
			}
		}

		const updated = await prisma.tournament.update({
			where: { id: tournamentId },
			data: {
				activeMarketType: marketType,
				marketOpenedAt: new Date(),
				marketClosesAt: parsedClosesAt,
			},
		});

		return res.status(200).json({
			message: `${marketType} opened successfully.`,
			tournament: updated,
		});
	} catch (error) {
		console.error('Update market error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * POST /api/tournaments/:tournamentId/teams/:teamId/invites
 * Captain sends an invitation to a campus player (free agent or on another team during market).
 * Body: { userId?: string, intraLogin?: string }
 */
export async function sendTeamInvite(req, res) {
	try {
		const tournamentId = isValidUuid(req.params.tournamentId);
		const teamId = isValidUuid(req.params.teamId);
		if (!tournamentId || !teamId) {
			return res.status(400).json({ message: 'Invalid tournament or team ID.' });
		}
		const { userId, intraLogin } = req.body || {};

		if (!userId && !intraLogin) {
			return res.status(400).json({ message: 'Provide either userId or intraLogin.' });
		}
		let cleanTargetUserId = null;
		if (userId !== undefined && userId !== null && userId !== '') {
			cleanTargetUserId = isValidUuid(userId);
			if (!cleanTargetUserId) {
				return res.status(400).json({ message: 'userId must be a valid UUID.' });
			}
		}
		if (intraLogin !== undefined && typeof intraLogin !== 'string') {
			return res.status(400).json({ message: 'intraLogin must be a valid string.' });
		}

		// 1. Verify role (SUPER_USER, campus BDS, or team CAPTAIN) & tournament/team scope
		const authCheck = await authorizeTeamRosterAction({
			tournamentId,
			teamId,
			user: req.user,
			requireCaptainForPlayer: true,
			captainOnlyMessage: 'Only the team captain can send invitations.',
			organizerScopeMessage: 'You are not authorized to invite players in this tournament.',
		});
		if (authCheck.error) {
			return res.status(authCheck.error.status).json({ message: authCheck.error.message });
		}
		const { tournament } = authCheck;

		// 2. Check if registration or tournament market is open (server time)
		const windowState = await isRosterWindowOpen(tournament);
		if (!windowState.open) {
			return res.status(400).json({ message: windowState.reason });
		}

		// 3. Check current team capacity
		const currentRosterCount = await prisma.teamMember.count({ where: { teamId } });
		if (currentRosterCount >= tournament.maxPlayersPerTeam) {
			return res.status(400).json({ message: 'Your team has already reached maximum player capacity.' });
		}

		// 4. Find target player in the same campus
		const targetPlayer = cleanTargetUserId
			? await prisma.user.findUnique({ where: { id: cleanTargetUserId } })
			: await prisma.user.findUnique({ where: { intraLogin: intraLogin.trim().toLowerCase() } });

		if (!targetPlayer || targetPlayer.role !== 'PLAYER' || targetPlayer.status !== 'ACTIVE') {
			return res.status(404).json({ message: 'Target player not found or inactive.' });
		}

		if (targetPlayer.campus !== tournament.campus) {
			return res.status(403).json({ message: `Player must belong to campus ${tournament.campus}.` });
		}

		// 5. Inspect player's existing membership in this tournament
		const existingMembership = await prisma.teamMember.findUnique({
			where: { tournamentId_userId: { tournamentId, userId: targetPlayer.id } },
		});

		if (existingMembership) {
			if (existingMembership.teamId === teamId) {
				return res.status(409).json({ message: 'Player is already in your team.' });
			}
			if (existingMembership.role === 'CAPTAIN') {
				return res.status(400).json({
					message: 'Cannot poach a captain from another team.',
				});
			}
			// During initial REGISTRATION before draw, block poaching from other teams unless market is open
			if (!windowState.marketType && !windowState.marketSessionOpen) {
				return res.status(409).json({
					message: 'Player already belongs to another team. Transfers are only allowed during an open Market.',
				});
			}
		}

		// 6. Prevent duplicate PENDING invite from the same team
		const duplicateInvite = await prisma.teamInvite.findFirst({
			where: {
				tournamentId,
				teamId,
				userId: targetPlayer.id,
				status: 'PENDING',
			},
		});

		if (duplicateInvite) {
			return res.status(409).json({ message: 'A pending invitation has already been sent to this player.' });
		}

		const invite = await prisma.teamInvite.create({
			data: {
				tournamentId,
				teamId,
				invitedById: req.user.id,
				userId: targetPlayer.id,
				marketType: windowState.marketType,
			},
			include: {
				team: { select: { id: true, name: true } },
				user: { select: { id: true, firstName: true, lastName: true, intraLogin: true } },
			},
		});

		return res.status(201).json({
			message: 'Invitation sent to player.',
			invite,
		});
	} catch (error) {
		console.error('Send team invite error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * GET /api/tournaments/invites/me
 * Player views all their pending invitations across tournaments.
 */
export async function getMyInvites(req, res) {
	try {
		const invites = await prisma.teamInvite.findMany({
			where: { userId: req.user.id, status: 'PENDING' },
			orderBy: { createdAt: 'desc' },
			include: {
				tournament: {
					select: {
						id: true,
						name: true,
						status: true,
						activeMarketType: true,
						marketClosesAt: true,
					},
				},
				team: { select: { id: true, name: true, logoUrl: true } },
				invitedBy: { select: { id: true, firstName: true, lastName: true, intraLogin: true, avatarUrl: true } },
			},
		});

		return res.status(200).json({ invites });
	} catch (error) {
		console.error('Get my invites error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

export async function getTeamInvites(req, res) {
		try {
			const { tournamentId, teamId } = req.params;
			const authCheck = await authorizeTeamRosterAction({
				tournamentId,
				teamId,
				user: req.user,
				requireCaptainForPlayer: true,
				captainOnlyMessage: 'Only the team captain can view this team invitation list.',
				organizerScopeMessage: 'You are not authorized to view invitations in this tournament.',
			});
			if (authCheck.error) {
				return res.status(authCheck.error.status).json({ message: authCheck.error.message });
			}

			const invites = await prisma.teamInvite.findMany({
				where: { tournamentId, teamId },
				orderBy: { createdAt: 'desc' },
				include: {
					user: { select: { id: true, firstName: true, lastName: true, intraLogin: true, avatarUrl: true } },
					invitedBy: { select: { id: true, firstName: true, lastName: true, intraLogin: true, avatarUrl: true } },
				},
			});
			return res.status(200).json({ invites });
		} catch (error) {
			console.error('Get team invites error:', error);
			return res.status(500).json({ message: 'Internal server error' });
		}
	}

export async function cancelTeamInvite(req, res) {
		try {
			const inviteId = isValidUuid(req.params.inviteId);
			if (!inviteId) {
				return res.status(400).json({ message: 'Invalid invitation ID.' });
			}
			const invite = await prisma.teamInvite.findUnique({
				where: { id: inviteId },
				include: { tournament: true, team: true },
			});
			if (!invite) return res.status(404).json({ message: 'Invitation not found.' });
			if (invite.status !== 'PENDING') {
				return res.status(400).json({ message: `Invitation is already ${invite.status}.` });
			}

			const authCheck = await authorizeTeamRosterAction({
				tournamentId: invite.tournamentId,
				teamId: invite.teamId,
				user: req.user,
				requireCaptainForPlayer: true,
				captainOnlyMessage: 'Only the team captain can cancel this invitation.',
				organizerScopeMessage: 'You are not authorized to cancel this invitation.',
			});
			if (authCheck.error) {
				return res.status(authCheck.error.status).json({ message: authCheck.error.message });
			}

			const cancelled = await prisma.teamInvite.update({
				where: { id: inviteId },
				data: { status: 'CANCELLED', respondedAt: new Date() },
			});
			return res.status(200).json({ message: 'Invitation cancelled.', invite: cancelled });
		} catch (error) {
			console.error('Cancel team invite error:', error);
			return res.status(500).json({ message: 'Internal server error' });
		}
	}

/**
 * POST /api/tournaments/invites/:inviteId/respond
 * Player accepts or declines an invitation.
 * Body: { action: "ACCEPT" | "DECLINE" }
 */
export async function respondToInvite(req, res) {
	try {
		const inviteId = isValidUuid(req.params.inviteId);
		if (!inviteId) {
			return res.status(400).json({ message: 'Invalid invitation ID.' });
		}
		const { action } = req.body || {};

		if (!['ACCEPT', 'DECLINE'].includes(action)) {
			return res.status(400).json({ message: 'action must be ACCEPT or DECLINE.' });
		}

		const invite = await prisma.teamInvite.findUnique({
			where: { id: inviteId },
			include: { tournament: true, team: true },
		});

		if (!invite) {
			return res.status(404).json({ message: 'Invitation not found.' });
		}

		if (invite.userId !== req.user.id) {
			return res.status(403).json({ message: 'This invitation does not belong to you.' });
		}

		if (invite.status !== 'PENDING') {
			return res.status(400).json({ message: `Invitation is already ${invite.status}.` });
		}

		// Handle DECLINE
		if (action === 'DECLINE') {
			const declined = await prisma.teamInvite.update({
				where: { id: inviteId },
				data: { status: 'DECLINED', respondedAt: new Date() },
			});
			return res.status(200).json({
				message: 'Invitation declined. Your current team status remains unchanged.',
				invite: declined,
			});
		}

		// Handle ACCEPT: verify market / registration window is still open (server time)
		const windowState = await isRosterWindowOpen(invite.tournament);
		if (!windowState.open) {
			await prisma.teamInvite.update({
				where: { id: inviteId },
				data: { status: 'EXPIRED' },
			});
			return res.status(400).json({ message: 'Cannot accept: the market/registration window has closed.' });
		}

		// Atomic transfer: validate capacity & minimum roster rules, leave old team, join new team
		await prisma.$transaction(async (tx) => {
			const destinationCount = await tx.teamMember.count({
				where: { teamId: invite.teamId },
			});

			if (destinationCount >= invite.tournament.maxPlayersPerTeam) {
				throw new Error('DESTINATION_TEAM_FULL');
			}

			const currentMembership = await tx.teamMember.findUnique({
				where: {
					tournamentId_userId: {
						tournamentId: invite.tournamentId,
						userId: req.user.id,
					},
				},
			});

			if (currentMembership) {
				if (currentMembership.role === 'CAPTAIN') {
					throw new Error('CAPTAIN_CANNOT_LEAVE');
				}

				// If tournament is ONGOING (market transfer), ensure old team doesn't drop below minPlayersPerTeam
				if (invite.tournament.status === 'ONGOING') {
					const oldTeamCount = await tx.teamMember.count({
						where: { teamId: currentMembership.teamId },
					});
					if (oldTeamCount - 1 < invite.tournament.minPlayersPerTeam) {
						throw new Error('OLD_TEAM_MIN_PLAYERS');
					}
				}

				await tx.teamMember.delete({ where: { id: currentMembership.id } });
			}

			// Join new team
			await tx.teamMember.create({
				data: {
					role: 'PLAYER',
					tournamentId: invite.tournamentId,
					teamId: invite.teamId,
					userId: req.user.id,
				},
			});

			// Mark this invite ACCEPTED and cancel other pending invites for this player in the same tournament
			await tx.teamInvite.update({
				where: { id: inviteId },
				data: { status: 'ACCEPTED', respondedAt: new Date() },
			});

			await tx.teamInvite.updateMany({
				where: {
					tournamentId: invite.tournamentId,
					userId: req.user.id,
					status: 'PENDING',
					id: { not: inviteId },
				},
				data: { status: 'CANCELLED' },
			});
		});

		return res.status(200).json({
			message: `You have joined ${invite.team.name}!`,
		});
	} catch (error) {
		if (error.message === 'DESTINATION_TEAM_FULL') {
			return res.status(400).json({ message: 'The destination team is now full.' });
		}
		if (error.message === 'CAPTAIN_CANNOT_LEAVE') {
			return res.status(400).json({ message: 'Captains cannot transfer to another team.' });
		}
		if (error.message === 'OLD_TEAM_MIN_PLAYERS') {
			return res.status(400).json({
				message: 'Transfer blocked: your current team would fall below the minimum required players.',
			});
		}
		console.error('Respond to invite error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}