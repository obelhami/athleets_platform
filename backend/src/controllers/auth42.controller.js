import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import {
	clearOAuthStateCookie,
	setAuthCookies,
	setNoCacheHeaders,
	setOAuthStateCookie,
} from '../utils/authCookies.js';
import { registerRefreshToken } from '../utils/refreshTokenStore.js';

const FT_ME_URL = 'https://api.intra.42.fr/v2/me';
const FT_TOKEN_URL = 'https://api.intra.42.fr/oauth/token';
const FT_AUTH_URL = 'https://api.intra.42.fr/oauth/authorize';

function getFrontendBaseUrl() {
	return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function getRoleRedirectPath(role) {
	switch (role) {
		case 'SUPER_USER':
		case 'BDS':
		case 'PLAYER':
		default:
			return '/dashboard';
	}
}

function redirectWithOAuthError(res, errorCode) {
	return res.redirect(
		`${getFrontendBaseUrl()}/login?oauthError=${encodeURIComponent(errorCode)}`
	);
}

function isMatchingState(providedState, savedState) {
	if (typeof providedState !== 'string' || typeof savedState !== 'string') {
		return false;
	}
	const providedBuf = Buffer.from(providedState);
	const savedBuf = Buffer.from(savedState);
	if (providedBuf.length === 0 || providedBuf.length !== savedBuf.length) {
		return false;
	}
	return crypto.timingSafeEqual(providedBuf, savedBuf);
}

export function redirectTo42(req, res) {
	setNoCacheHeaders(res);

	if (!process.env.FT_CLIENT_ID || !process.env.FT_REDIRECT_URI) {
		console.error('42 OAuth initiation error: Missing FT_CLIENT_ID or FT_REDIRECT_URI');
		return redirectWithOAuthError(res, 'oauth_failed');
	}

	const state = crypto.randomBytes(16).toString('hex');

	setOAuthStateCookie(res, state, req);

	const params = new URLSearchParams({
		client_id: process.env.FT_CLIENT_ID,
		redirect_uri: process.env.FT_REDIRECT_URI,
		response_type: 'code',
		scope: 'public',
		state,
	});

	return res.redirect(`${FT_AUTH_URL}?${params.toString()}`);
}

export async function handle42Callback(req, res) {
	setNoCacheHeaders(res);

	try {
		const { code, state, error: oauthError } = req.query;
		const savedState = req.cookies?.oauth_state;

		clearOAuthStateCookie(res, req);

		if (oauthError) {
			const errorCode =
				oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed';
			return redirectWithOAuthError(res, errorCode);
		}

		if (
			!code ||
			typeof code !== 'string' ||
			!isMatchingState(state, savedState)
		) {
			return redirectWithOAuthError(res, 'oauth_invalid_state');
		}

		if (!process.env.FT_CLIENT_ID || !process.env.FT_CLIENT_SECRET || !process.env.FT_REDIRECT_URI) {
			console.error('42 OAuth callback error: Missing OAuth environment configuration');
			return redirectWithOAuthError(res, 'oauth_failed');
		}

		// 1. Exchange authorization code for 42 access token
		const tokenRes = await fetch(FT_TOKEN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				grant_type: 'authorization_code',
				client_id: process.env.FT_CLIENT_ID,
				client_secret: process.env.FT_CLIENT_SECRET,
				code,
				redirect_uri: process.env.FT_REDIRECT_URI,
			}),
		});

		if (!tokenRes.ok) {
			console.error(`42 OAuth token exchange failed with status ${tokenRes.status}`);
			return redirectWithOAuthError(res, 'oauth_token_failed');
		}

		const tokenData = await tokenRes.json().catch(() => null);
		const ftAccessToken = tokenData?.access_token;
		if (!ftAccessToken) {
			return redirectWithOAuthError(res, 'oauth_token_failed');
		}

		// 2. Fetch student profile from 42 API
		const meRes = await fetch(FT_ME_URL, {
			headers: { Authorization: `Bearer ${ftAccessToken}` },
		});

		if (!meRes.ok) {
			console.error(`42 OAuth profile fetch failed with status ${meRes.status}`);
			return redirectWithOAuthError(res, 'oauth_profile_failed');
		}

		const profile = await meRes.json().catch(() => null);
		if (!profile?.id || !profile?.email || !profile?.login) {
			return redirectWithOAuthError(res, 'oauth_profile_failed');
		}

		// 3. Extract primary 42 campus
		const primaryCampusUser =
			profile.campus_users?.find((cu) => cu.is_primary) || profile.campus_users?.[0];
		const ftCampus = profile.campus?.find((c) => c.id === primaryCampusUser?.campus_id);

		if (!ftCampus?.name || !ftCampus.name.trim()) {
			return redirectWithOAuthError(res, 'oauth_no_campus');
		}

		const campus = ftCampus.name.trim();
		const normalizedEmail = profile.email.trim().toLowerCase();
		const avatarUrl = profile.image?.versions?.medium || profile.image?.link || null;
		const firstName = (profile.first_name || profile.login).trim();
		const lastName = (profile.last_name || '').trim();

		// 4. Find or create User while preserving existing role and status rules
		let user = await prisma.user.findUnique({
			where: { intraId: profile.id },
		});

		if (user) {
			if (user.status !== 'ACTIVE') {
				return redirectWithOAuthError(res, 'oauth_account_inactive');
			}

			user = await prisma.user.update({
				where: { id: user.id },
				data: {
					email: normalizedEmail,
					firstName,
					lastName,
					intraLogin: profile.login,
					avatarUrl,
					campus,
				},
			});
		} else {
			const existingByEmail = await prisma.user.findUnique({
				where: { email: normalizedEmail },
			});

			if (existingByEmail) {
				if (existingByEmail.role !== 'PLAYER') {
					return redirectWithOAuthError(res, 'oauth_account_conflict');
				}
				if (existingByEmail.status !== 'ACTIVE') {
					return redirectWithOAuthError(res, 'oauth_account_inactive');
				}

				user = await prisma.user.update({
					where: { id: existingByEmail.id },
					data: {
						intraId: profile.id,
						intraLogin: profile.login,
						avatarUrl,
						firstName: existingByEmail.firstName || firstName,
						lastName: existingByEmail.lastName || lastName,
						campus: existingByEmail.campus || campus,
					},
				});
			} else {
				user = await prisma.user.create({
					data: {
						email: normalizedEmail,
						firstName,
						lastName,
						role: 'PLAYER',
						status: 'ACTIVE',
						intraId: profile.id,
						intraLogin: profile.login,
						avatarUrl,
						campus,
					},
				});
			}
		}

		// 5. Issue access and refresh JWTs in HTTP-only cookies and persist refresh session
		const issued = setAuthCookies(res, user, req);
		await registerRefreshToken({
			jti: issued.jti,
			familyId: issued.familyId,
			userId: user.id,
			expiresAtMs: issued.expiresAtMs,
		});

		return res.redirect(`${getFrontendBaseUrl()}${getRoleRedirectPath(user.role)}`);
	} catch (error) {
		console.error('42 OAuth callback error:', error.message);
		return redirectWithOAuthError(res, 'oauth_failed');
	}
}