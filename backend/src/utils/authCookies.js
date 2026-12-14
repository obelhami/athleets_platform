import {
	getAccessTokenMaxAgeMs,
	getRefreshTokenMaxAgeMs,
	signAccessToken,
	signRefreshToken,
} from './jwt.js';

export const ACCESS_COOKIE_NAME = 'access_token';
export const REFRESH_COOKIE_NAME = 'refresh_token';
export const OAUTH_STATE_COOKIE_NAME = 'oauth_state';

function isSecureCookie(req) {
	if (process.env.COOKIE_SECURE === 'true') return true;
	if (process.env.COOKIE_SECURE === 'false') return false;

	if (req) {
		if (req.secure) return true;
		const forwardedProto = req.headers?.['x-forwarded-proto'];
		if (
			typeof forwardedProto === 'string' &&
			forwardedProto.split(',')[0].trim().toLowerCase() === 'https'
		) {
			return true;
		}
	}

	const frontendUrl = process.env.FRONTEND_URL || '';
	return process.env.NODE_ENV === 'production' && frontendUrl.startsWith('https://');
}

function baseCookieOptions(path = '/', req = null) {
	return {
		httpOnly: true,
		sameSite: 'none',
		secure: isSecureCookie(req),
		path,
	};
}

export function setNoCacheHeaders(res) {
	res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
	res.set('Pragma', 'no-cache');
	res.set('Expires', '0');
}

export function setAccessTokenCookie(res, accessToken, req = null) {
	res.cookie(ACCESS_COOKIE_NAME, accessToken, {
		...baseCookieOptions('/', req),
		maxAge: getAccessTokenMaxAgeMs(),
	});
}

export function setRefreshTokenCookie(res, refreshToken, req = null) {
	res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
		...baseCookieOptions('/api/auth', req),
		maxAge: getRefreshTokenMaxAgeMs(),
	});
}

export function setAuthCookies(res, user, req = null, options = {}) {
	const accessToken = signAccessToken(user);
	const refresh = signRefreshToken(user, options);

	// Clear any legacy root-scoped refresh cookie so only /api/auth refresh_token exists
	res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions('/', req));
	setAccessTokenCookie(res, accessToken, req);
	setRefreshTokenCookie(res, refresh.token, req);

	return {
		accessToken,
		refreshToken: refresh.token,
		jti: refresh.jti,
		familyId: refresh.familyId,
		expiresAtMs: refresh.expiresAtMs,
	};
}

export function setOAuthStateCookie(res, state, req = null) {
	res.cookie(OAUTH_STATE_COOKIE_NAME, state, {
		...baseCookieOptions('/', req),
		maxAge: 10 * 60 * 1000,
	});
}

export function clearOAuthStateCookie(res, req = null) {
	res.clearCookie(OAUTH_STATE_COOKIE_NAME, baseCookieOptions('/', req));
}

export function clearAuthCookies(res, req = null) {
	res.clearCookie(ACCESS_COOKIE_NAME, baseCookieOptions('/', req));
	res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions('/api/auth', req));
	res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions('/', req));
	res.clearCookie(OAUTH_STATE_COOKIE_NAME, baseCookieOptions('/', req));
}
