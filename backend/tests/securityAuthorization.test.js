import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/lib/prisma.js';
import { signAccessToken } from '../src/utils/jwt.js';

const BASE_URL = process.env.API_TEST_BASE_URL || 'http://127.0.0.1:5001';
const ALLOWED_ORIGIN = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
const RUN_TAG = crypto.randomBytes(4).toString('hex');

const cleanup = {
	tournamentIds: [],
	userIds: [],
	bdsTempIds: [],
};

async function api(method, path, token = null, body = null) {
	const headers = {
		Origin: ALLOWED_ORIGIN,
	};
	if (token) {
		headers.Cookie = `access_token=${token}`;
	}
	if (body !== null) {
		headers['Content-Type'] = 'application/json';
	}
	const res = await fetch(`${BASE_URL}${path}`, {
		method,
		headers,
		body: body !== null ? JSON.stringify(body) : undefined,
	});
	const json = await res.json().catch(() => null);
	return { status: res.status, json };
}

async function createUserFixture({ role, campus, status = 'ACTIVE', tag }) {
	const login = `sec_${tag}_${RUN_TAG}`.toLowerCase();
	const user = await prisma.user.create({
		data: {
			email: `${login}@sec-test.1337.ma`,
			intraLogin: login,
			firstName: `Sec_${tag}`,
			lastName: RUN_TAG,
			role,
			campus,
			status,
		},
	});
	cleanup.userIds.push(user.id);
	return { user, token: signAccessToken(user) };
}

describe('Athleets Complete Security & Authorization Suite', () => {
	let superUser;
	let bdsBg1;
	let bdsBg2;
	let bdsKh;
	let suspendedUser;
	let pendingUser;
	let capTeamA;
	let capTeamB;
	let memberA;
	let outsiderPlayer;
	let playerKh;

	let tBg;
	let tKh;
	let tCancelled;
	let groupBgA;
	let teamBgA;
	let teamBgB;
	let teamKh1;
	let teamKh2;
	let matchBg;
	let matchKh;
	let pendingInviteId;
	let foreignNotificationId;

	before(async () => {
		superUser = await createUserFixture({ role: 'SUPER_USER', campus: null, tag: 'super' });
		bdsBg1 = await createUserFixture({ role: 'BDS', campus: 'Benguerir', tag: 'bds_bg1' });
		bdsBg2 = await createUserFixture({ role: 'BDS', campus: 'Benguerir', tag: 'bds_bg2' });
		bdsKh = await createUserFixture({ role: 'BDS', campus: 'Khouribga', tag: 'bds_kh' });
		suspendedUser = await createUserFixture({
			role: 'PLAYER',
			campus: 'Benguerir',
			status: 'SUSPENDED',
			tag: 'susp',
		});
		pendingUser = await createUserFixture({
			role: 'BDS',
			campus: 'Benguerir',
			status: 'PENDING',
			tag: 'pend',
		});
		capTeamA = await createUserFixture({ role: 'PLAYER', campus: 'Benguerir', tag: 'capA' });
		capTeamB = await createUserFixture({ role: 'PLAYER', campus: 'Benguerir', tag: 'capB' });
		memberA = await createUserFixture({ role: 'PLAYER', campus: 'Benguerir', tag: 'memA' });
		outsiderPlayer = await createUserFixture({ role: 'PLAYER', campus: 'Benguerir', tag: 'out' });
		playerKh = await createUserFixture({ role: 'PLAYER', campus: 'Khouribga', tag: 'pKh' });

		tBg = await prisma.tournament.create({
			data: {
				name: `Sec_BG_${RUN_TAG}`,
				campus: 'Benguerir',
				format: 'GROUPS',
				status: 'REGISTRATION',
				teamCount: 4,
				minPlayersPerTeam: 1,
				maxPlayersPerTeam: 8,
				groupCount: 2,
				qualifiersCount: 1,
				startDate: new Date('2026-12-28T00:00:00.000Z'),
				bdsId: bdsBg1.user.id,
			},
		});
		cleanup.tournamentIds.push(tBg.id);

		tKh = await prisma.tournament.create({
			data: {
				name: `Sec_KH_${RUN_TAG}`,
				campus: 'Khouribga',
				format: 'LIGA',
				status: 'ONGOING',
				teamCount: 4,
				minPlayersPerTeam: 1,
				maxPlayersPerTeam: 8,
				qualifiersCount: 1,
				startDate: new Date('2026-12-28T00:00:00.000Z'),
				bdsId: bdsKh.user.id,
			},
		});
		cleanup.tournamentIds.push(tKh.id);

		tCancelled = await prisma.tournament.create({
			data: {
				name: `Sec_Cancelled_${RUN_TAG}`,
				campus: 'Benguerir',
				format: 'LIGA',
				status: 'CANCELLED',
				teamCount: 4,
				minPlayersPerTeam: 1,
				maxPlayersPerTeam: 8,
				qualifiersCount: 1,
				startDate: new Date('2026-12-28T00:00:00.000Z'),
				bdsId: bdsBg1.user.id,
			},
		});
		cleanup.tournamentIds.push(tCancelled.id);

		await prisma.team.create({
			data: {
				tournamentId: tCancelled.id,
				name: `CancelledClub_${RUN_TAG}`,
				logoUrl: '/team-logos/pl-claret-crown.svg',
			},
		});

		groupBgA = await prisma.group.create({
			data: { tournamentId: tBg.id, name: 'Group A' },
		});
		teamBgA = await prisma.team.create({
			data: {
				tournamentId: tBg.id,
				groupId: groupBgA.id,
				name: `BG_TeamA_${RUN_TAG}`,
				logoUrl: '/team-logos/pl-crimson-cannon.svg',
			},
		});
		teamBgB = await prisma.team.create({
			data: {
				tournamentId: tBg.id,
				groupId: groupBgA.id,
				name: `BG_TeamB_${RUN_TAG}`,
				logoUrl: '/team-logos/pl-ruby-wings.svg',
			},
		});
		teamKh1 = await prisma.team.create({
			data: {
				tournamentId: tKh.id,
				name: `KH_Team1_${RUN_TAG}`,
				logoUrl: '/team-logos/pl-crimson-cannon.svg',
			},
		});
		teamKh2 = await prisma.team.create({
			data: {
				tournamentId: tKh.id,
				name: `KH_Team2_${RUN_TAG}`,
				logoUrl: '/team-logos/pl-sky-vessel.svg',
			},
		});

		await prisma.teamMember.createMany({
			data: [
				{ tournamentId: tBg.id, teamId: teamBgA.id, userId: capTeamA.user.id, role: 'CAPTAIN' },
				{ tournamentId: tBg.id, teamId: teamBgA.id, userId: memberA.user.id, role: 'PLAYER' },
				{ tournamentId: tBg.id, teamId: teamBgB.id, userId: capTeamB.user.id, role: 'CAPTAIN' },
			],
		});

		matchBg = await prisma.match.create({
			data: {
				tournamentId: tBg.id,
				groupId: groupBgA.id,
				stage: 'GROUP',
				roundNumber: 1,
				homeTeamId: teamBgA.id,
				awayTeamId: teamBgB.id,
				status: 'SCHEDULED',
			},
		});

		matchKh = await prisma.match.create({
			data: {
				tournamentId: tKh.id,
				stage: 'LIGA',
				roundNumber: 1,
				homeTeamId: teamKh1.id,
				awayTeamId: teamKh2.id,
				status: 'LIVE',
			},
		});

		const inv = await prisma.teamInvite.create({
			data: {
				tournamentId: tBg.id,
				teamId: teamBgB.id,
				invitedById: capTeamB.user.id,
				userId: outsiderPlayer.user.id,
				status: 'PENDING',
			},
		});
		pendingInviteId = inv.id;

		const marketSess = await prisma.marketSession.create({
			data: {
				tournamentId: tBg.id,
				status: 'CLOSED',
				durationSeconds: 60,
				closesAt: new Date(Date.now() - 1000),
				closedAt: new Date(Date.now() - 1000),
				activatedById: bdsBg1.user.id,
			},
		});

		const notif = await prisma.notification.create({
			data: {
				type: 'MARKET_OPENED',
				title: 'Private Notif',
				message: 'Belongs to memberA only',
				userId: memberA.user.id,
				tournamentId: tBg.id,
				marketSessionId: marketSess.id,
			},
		});
		foreignNotificationId = notif.id;
	});

	after(async () => {
		if (cleanup.tournamentIds.length > 0) {
			await prisma.matchEvent.deleteMany({
				where: { match: { tournamentId: { in: cleanup.tournamentIds } } },
			});
			await prisma.match.deleteMany({
				where: { tournamentId: { in: cleanup.tournamentIds } },
			});
			await prisma.tournament.deleteMany({
				where: { id: { in: cleanup.tournamentIds } },
			});
		}
		if (cleanup.bdsTempIds.length > 0) {
			await prisma.bDSTemp.deleteMany({ where: { id: { in: cleanup.bdsTempIds } } });
		}
		if (cleanup.userIds.length > 0) {
			await prisma.user.deleteMany({ where: { id: { in: cleanup.userIds } } });
		}
		await prisma.$disconnect();
	});

	describe('Authentication & Account Status Enforcement', () => {
		it('rejects unauthenticated requests across protected endpoints with 401', async () => {
			for (const [method, path] of [
				['GET', '/api/auth/me'],
				['GET', '/api/tournaments'],
				['GET', '/api/admin/overview'],
				['GET', '/api/notifications'],
				['POST', '/api/tournaments'],
				['DELETE', `/api/tournaments/${tBg.id}`],
			]) {
				const res = await api(method, path);
				assert.equal(res.status, 401, `${method} ${path} must return 401`);
			}
		});

		it('rejects forged/invalid and expired JWT tokens with 401', async () => {
			const forged = jwt.sign(
				{ sub: superUser.user.id, role: 'SUPER_USER', tv: 0, type: 'access' },
				'wrong-secret-key',
				{ algorithm: 'HS256', issuer: 'athleets-api', audience: 'athleets-client', expiresIn: 60 }
			);
			const expired = jwt.sign(
				{ sub: superUser.user.id, role: 'SUPER_USER', tv: 0, type: 'access' },
				process.env.JWT_ACCESS_SECRET,
				{ algorithm: 'HS256', issuer: 'athleets-api', audience: 'athleets-client', expiresIn: -10 }
			);

			const resForged = await api('GET', '/api/tournaments', forged);
			const resExpired = await api('GET', '/api/tournaments', expired);
			assert.equal(resForged.status, 401);
			assert.equal(resExpired.status, 401);
			assert.equal(resExpired.json?.code, 'TOKEN_EXPIRED');
		});

		it('rejects SUSPENDED and PENDING accounts with 403', async () => {
			const resSusp = await api('GET', '/api/tournaments', suspendedUser.token);
			const resPend = await api('GET', '/api/tournaments', pendingUser.token);
			assert.equal(resSusp.status, 403);
			assert.equal(resPend.status, 403);
		});

		it('rejects revoked session when tokenVersion mismatches database', async () => {
			const staleToken = jwt.sign(
				{ sub: bdsBg1.user.id, role: 'BDS', campus: 'Benguerir', tv: 99, type: 'access' },
				process.env.JWT_ACCESS_SECRET,
				{ algorithm: 'HS256', issuer: 'athleets-api', audience: 'athleets-client', expiresIn: 60 }
			);
			const res = await api('GET', '/api/tournaments', staleToken);
			assert.equal(res.status, 401);
			assert.equal(res.json?.code, 'TOKEN_REVOKED');
		});
	});

	describe('Role & Campus Permissions', () => {
		it('SUPER_USER manages all campuses and admin routes globally', async () => {
			const adminOverview = await api('GET', '/api/admin/overview', superUser.token);
			assert.equal(adminOverview.status, 200);

			const editBg = await api('PATCH', `/api/tournaments/${tBg.id}`, superUser.token, {
				name: `Sec_BG_Super_${RUN_TAG}`,
			});
			const editKh = await api('PATCH', `/api/tournaments/${tKh.id}`, superUser.token, {
				name: `Sec_KH_Super_${RUN_TAG}`,
			});
			assert.equal(editBg.status, 200);
			assert.equal(editKh.status, 200);
		});

		it('same-campus peer BDS manages tournaments created by another BDS on their campus', async () => {
			const resEdit = await api('PATCH', `/api/tournaments/${tBg.id}`, bdsBg2.token, {
				name: `Sec_BG_PeerBDS_${RUN_TAG}`,
			});
			const resSched = await api('PATCH', `/api/matches/${matchBg.id}/schedule`, bdsBg2.token, {
				scheduledAt: '2026-12-29T15:00:00.000Z',
			});
			assert.equal(resEdit.status, 200);
			assert.equal(resSched.status, 200);
		});

		it('BDS cannot access SUPER_USER admin endpoints or spoof campus on creation', async () => {
			const adminRes = await api('GET', '/api/admin/overview', bdsBg1.token);
			const adminReqs = await api('GET', '/api/admin/bds/requests', bdsBg1.token);
			const spoofCampus = await api('POST', '/api/tournaments', bdsBg1.token, {
				name: `Spoof_KH_${RUN_TAG}`,
				campus: 'Khouribga',
				format: 'LIGA',
				teamCount: 4,
				startDate: '2026-12-30T00:00:00.000Z',
			});
			assert.equal(adminRes.status, 403);
			assert.equal(adminReqs.status, 403);
			assert.equal(spoofCampus.status, 403);
		});

		it('CAPTAIN manages only their own team roster/invites and cannot access admin/BDS ops', async () => {
			// Authorized own-team invite & player removal
			const inviteRes = await api(
				'POST',
				`/api/tournaments/${tBg.id}/teams/${teamBgA.id}/invites`,
				capTeamA.token,
				{ userId: outsiderPlayer.user.id }
			);
			assert.equal(inviteRes.status, 201);

			const cancelRes = await api(
				'PATCH',
				`/api/tournaments/invites/${inviteRes.json.invite.id}/cancel`,
				capTeamA.token
			);
			assert.equal(cancelRes.status, 200);

			const removeRes = await api(
				'DELETE',
				`/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members/${memberA.user.id}`,
				capTeamA.token
			);
			assert.equal(removeRes.status, 200);

			// Restore memberA for later tests
			await prisma.teamMember.create({
				data: { tournamentId: tBg.id, teamId: teamBgA.id, userId: memberA.user.id, role: 'PLAYER' },
			});

			// Forbidden: CAPTAIN managing Team B or administrative endpoints
			for (const [method, path, body] of [
				['POST', `/api/tournaments/${tBg.id}/teams/${teamBgB.id}/members`, { userId: outsiderPlayer.user.id }],
				['DELETE', `/api/tournaments/${tBg.id}/teams/${teamBgB.id}/members/${capTeamB.user.id}`, null],
				['GET', `/api/tournaments/${tBg.id}/teams/${teamBgB.id}/eligible-players`, null],
				['PATCH', `/api/tournaments/${tBg.id}`, { name: 'Hacked' }],
				['DELETE', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}`, null],
				['POST', '/api/groups', { tournamentId: tBg.id, name: 'HackGroup' }],
				['PATCH', `/api/matches/${matchBg.id}/schedule`, { scheduledAt: '2026-12-29T18:00:00.000Z' }],
			]) {
				const r = await api(method, path, capTeamA.token, body);
				assert.equal(r.status, 403, `CAPTAIN ${method} ${path} must return 403`);
			}
		});

		it('regular PLAYER is rejected (403) on all administrative and roster mutations', async () => {
			for (const [method, path, body] of [
				['POST', '/api/tournaments', { name: 'PlayerCup', campus: 'Benguerir', format: 'LIGA', teamCount: 4, startDate: '2026-12-30' }],
				['PATCH', `/api/tournaments/${tBg.id}`, { name: 'PlayerEdit' }],
				['DELETE', `/api/tournaments/${tBg.id}`, null],
				['POST', `/api/tournaments/${tBg.id}/teams`, { name: 'PlayerClub' }],
				['PATCH', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}`, { name: 'Renamed' }],
				['DELETE', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}`, null],
				['PUT', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}/captain`, { userId: outsiderPlayer.user.id }],
				['POST', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members`, { userId: outsiderPlayer.user.id }],
				['DELETE', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members/${memberA.user.id}`, null],
				['POST', '/api/groups', { tournamentId: tBg.id, name: 'G_Hack' }],
				['POST', `/api/groups/${groupBgA.id}/teams`, { teamId: teamBgA.id }],
				['POST', '/api/matches', { tournamentId: tBg.id, stage: 'GROUP', roundNumber: 2, homeTeamId: teamBgA.id, awayTeamId: teamBgB.id }],
				['PATCH', `/api/matches/${matchBg.id}/start`, null],
				['POST', '/api/market/activate', { tournamentId: tBg.id, durationSeconds: 60 }],
				['GET', '/api/admin/overview', null],
			]) {
				const r = await api(method, path, outsiderPlayer.token, body);
				assert.equal(r.status, 403, `PLAYER ${method} ${path} must return 403`);
			}
		});
	});

	describe('IDOR, Cross-Campus Isolation & Input Validation', () => {
		it('blocks cross-campus BDS on Khouribga tournament, teams, groups, matches, and markets', async () => {
			for (const [method, path, body] of [
				['GET', `/api/tournaments/${tKh.id}/teams`, null],
				['GET', `/api/tournaments/${tKh.id}/groups`, null],
				['GET', `/api/tournaments/${tKh.id}/players`, null],
				['GET', `/api/tournaments/${tKh.id}/matches`, null],
				['GET', `/api/tournaments/${tKh.id}/statistics`, null],
				['GET', `/api/tournaments/${tKh.id}/eligible-players`, null],
				['GET', `/api/tournaments/logos/availability?tournamentId=${tKh.id}`, null],
				['PATCH', `/api/tournaments/${tKh.id}`, { name: 'CrossCampusHack' }],
				['DELETE', `/api/tournaments/${tKh.id}`, null],
				['POST', `/api/tournaments/${tKh.id}/teams`, { name: 'IntruderClub' }],
				['DELETE', `/api/tournaments/${tKh.id}/teams/${teamKh1.id}`, null],
				['GET', `/api/matches/${matchKh.id}`, null],
				['POST', `/api/matches/${matchKh.id}/events`, { type: 'GOAL', teamId: teamKh1.id, playerId: playerKh.user.id }],
				['PATCH', `/api/matches/${matchKh.id}/finish`, null],
				['DELETE', `/api/matches/${matchKh.id}`, null],
				['GET', `/api/market?tournamentId=${tKh.id}`, null],
				['POST', '/api/market/activate', { tournamentId: tKh.id, durationSeconds: 60 }],
			]) {
				const r = await api(method, path, bdsBg1.token, body);
				assert.equal(r.status, 403, `Cross-campus BDS ${method} ${path} must return 403`);
			}
		});

		it('scopes unfiltered logos/availability strictly to caller campus and non-cancelled tournaments for PLAYER', async () => {
			const resBdsKh = await api('GET', '/api/tournaments/logos/availability', bdsKh.token);
			assert.equal(resBdsKh.status, 200);
			assert.ok(
				resBdsKh.json.takenLogos.every((item) => item.tournamentId === tKh.id || !cleanup.tournamentIds.includes(item.tournamentId) || item.tournamentId !== tBg.id),
				'Khouribga BDS must not see Benguerir tournament logos'
			);
			assert.equal(
				resBdsKh.json.takenLogos.some((item) => item.tournamentId === tBg.id || item.tournamentId === tCancelled.id),
				false
			);

			const resPlayerBg = await api('GET', '/api/tournaments/logos/availability', outsiderPlayer.token);
			assert.equal(resPlayerBg.status, 200);
			assert.equal(
				resPlayerBg.json.takenLogos.some((item) => item.tournamentId === tCancelled.id || item.tournamentId === tKh.id),
				false,
				'PLAYER must not see CANCELLED or other-campus logos'
			);
		});

		it('blocks IDOR on user invites, notifications, and non-member team rosters', async () => {
			// memberA trying to accept/decline outsiderPlayer's invite -> 403
			const stealInvite = await api(
				'POST',
				`/api/tournaments/invites/${pendingInviteId}/respond`,
				memberA.token,
				{ action: 'ACCEPT' }
			);
			assert.equal(stealInvite.status, 403);

			// outsiderPlayer trying to read/mark memberA's notification -> 404
			const readForeignNotif = await api(
				'PATCH',
				`/api/notifications/${foreignNotificationId}/read`,
				outsiderPlayer.token
			);
			assert.equal(readForeignNotif.status, 404);

			// outsiderPlayer trying to read teamBgA roster (non-member) -> 403
			const readForeignRoster = await api(
				'GET',
				`/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members`,
				outsiderPlayer.token
			);
			assert.equal(readForeignRoster.status, 403);

			// Confirm no email leak in PLAYER responses
			const tList = await api('GET', '/api/tournaments', memberA.token);
			const bgEntry = tList.json.tournaments.find((t) => t.id === tBg.id);
			assert.equal(bgEntry?.bds?.email, undefined);

			const rosterRes = await api(
				'GET',
				`/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members`,
				memberA.token
			);
			assert.equal(rosterRes.status, 200);
			assert.equal(rosterRes.json.team.members[0]?.user?.email, undefined);
		});

		it('returns 400 (never 500) on malformed UUID path or body IDs', async () => {
			for (const [method, path, body] of [
				['PATCH', '/api/tournaments/not-a-uuid/market', { marketType: null }],
				['POST', '/api/tournaments/not-a-uuid/teams/not-a-uuid/invites', { userId: 'bad-id' }],
				['PATCH', '/api/tournaments/invites/not-a-uuid/cancel', null],
				['POST', '/api/tournaments/invites/not-a-uuid/respond', { action: 'DECLINE' }],
				['DELETE', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}/members/not-a-uuid`, null],
				['POST', '/api/admin/bds/not-a-uuid/accept', null],
				['DELETE', '/api/admin/bds/not-a-uuid', null],
			]) {
				const token = path.startsWith('/api/admin')
					? superUser.token
					: path.includes('/respond')
						? outsiderPlayer.token
						: bdsBg1.token;
				const r = await api(method, path, token, body);
				assert.equal(r.status, 400, `Malformed ID ${method} ${path} should return 400, got ${r.status}`);
			}
		});
	});

	describe('Mass Assignment & Unmodified Persistence Verification', () => {
		it('ignores or rejects protected fields (role, campus, status, bdsId) and leaves DB unchanged', async () => {
			// 1. BDS attempting to mutate campus/bdsId/status/role via PATCH /api/tournaments/:id
			const patchRes = await api('PATCH', `/api/tournaments/${tBg.id}`, bdsBg1.token, {
				name: `Sec_BG_MassAssign_${RUN_TAG}`,
				campus: 'Khouribga',
				status: 'COMPLETED',
				bdsId: superUser.user.id,
				role: 'SUPER_USER',
			});
			assert.equal(patchRes.status, 200);

			const dbTournament = await prisma.tournament.findUnique({ where: { id: tBg.id } });
			assert.equal(dbTournament.campus, 'Benguerir');
			assert.equal(dbTournament.status, 'REGISTRATION');
			assert.equal(dbTournament.bdsId, bdsBg1.user.id);

			// 2. Unauthorized PLAYER attempts on match result & tournament settings do NOT mutate DB
			const preMatch = await prisma.match.findUnique({ where: { id: matchBg.id } });
			const preCaptain = await prisma.teamMember.findFirst({
				where: { teamId: teamBgA.id, role: 'CAPTAIN' },
			});

			await api('PATCH', `/api/matches/${matchBg.id}/result`, outsiderPlayer.token, {
				homeScore: 9,
				awayScore: 0,
			});
			await api('PUT', `/api/tournaments/${tBg.id}/teams/${teamBgA.id}/captain`, outsiderPlayer.token, {
				userId: outsiderPlayer.user.id,
			});
			await api('PATCH', `/api/tournaments/${tBg.id}`, outsiderPlayer.token, {
				name: 'MUST_NOT_CHANGE',
			});

			const postMatch = await prisma.match.findUnique({ where: { id: matchBg.id } });
			const postCaptain = await prisma.teamMember.findFirst({
				where: { teamId: teamBgA.id, role: 'CAPTAIN' },
			});
			const postTournament = await prisma.tournament.findUnique({ where: { id: tBg.id } });

			assert.equal(postMatch.homeScore, preMatch.homeScore);
			assert.equal(postMatch.awayScore, preMatch.awayScore);
			assert.equal(postCaptain.userId, preCaptain.userId);
			assert.equal(postTournament.name, `Sec_BG_MassAssign_${RUN_TAG}`);
		});
	});
});
