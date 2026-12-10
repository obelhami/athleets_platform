import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const DEFAULT_ACCESS_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const JWT_ISSUER = 'athleets-api';
const JWT_AUDIENCE = 'athleets-client';
const JWT_ALGORITHM = 'HS256';

function getAccessSecret() {
	const secret = process.env.JWT_ACCESS_SECRET;
	if (!secret) {
		throw new Error('JWT_ACCESS_SECRET is not configured');
	}
	return secret;
}

function getRefreshSecret() {
	const secret = process.env.JWT_REFRESH_SECRET;
	if (!secret) {
		throw new Error('JWT_REFRESH_SECRET is not configured');
	}
	return secret;
}

export function parseDurationToMs(raw, fallbackMs) {
	if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
		return Math.floor(raw * 1000);
	}

	const trimmed = String(raw || '').trim();
	if (!trimmed) return fallbackMs;

	if (/^\d+$/.test(trimmed)) {
		const seconds = Number(trimmed);
		return seconds > 0 ? seconds * 1000 : fallbackMs;
	}

	const match = trimmed.match(/^(\d+)\s*(ms|s|m|h|d|w)$/i);
	if (!match) return fallbackMs;

	const amount = Number(match[1]);
	if (!Number.isFinite(amount) || amount <= 0) return fallbackMs;

	const unit = match[2].toLowerCase();
	const multipliers = {
		ms: 1,
		s: 1000,
		m: 60 * 1000,
		h: 60 * 60 * 1000,
		d: 24 * 60 * 60 * 1000,
		w: 7 * 24 * 60 * 60 * 1000,
	};
	return amount * multipliers[unit];
}

export function getAccessTokenMaxAgeMs() {
	return parseDurationToMs(process.env.JWT_ACCESS_EXPIRES_IN || '15m', DEFAULT_ACCESS_MS);
}

export function getRefreshTokenMaxAgeMs() {
	return parseDurationToMs(process.env.JWT_REFRESH_EXPIRES_IN || '7d', DEFAULT_REFRESH_MS);
}

export function signAccessToken(account) {
	const maxAgeMs = getAccessTokenMaxAgeMs();
	const expiresInSeconds = Math.max(1, Math.floor(maxAgeMs / 1000));

	return jwt.sign(
		{
			sub: account.id,
			role: account.role,
			campus: account.campus ?? null,
			tv: Number.isInteger(account.tokenVersion) ? account.tokenVersion : 0,
			type: 'access',
		},
		getAccessSecret(),
		{
			algorithm: JWT_ALGORITHM,
			expiresIn: expiresInSeconds,
			issuer: JWT_ISSUER,
			audience: JWT_AUDIENCE,
		}
	);
}

export function verifyAccessToken(token) {
	const payload = jwt.verify(token, getAccessSecret(), {
		algorithms: [JWT_ALGORITHM],
		issuer: JWT_ISSUER,
		audience: JWT_AUDIENCE,
	});
	if (payload?.type !== 'access' || typeof payload?.sub !== 'string') {
		throw new Error('Invalid access token payload');
	}
	return payload;
}

export function signRefreshToken(account, { familyId } = {}) {
	const maxAgeMs = getRefreshTokenMaxAgeMs();
	const expiresInSeconds = Math.max(1, Math.floor(maxAgeMs / 1000));
	const jti = crypto.randomUUID();
	const fid = familyId || crypto.randomUUID();

	const token = jwt.sign(
		{
			sub: account.id,
			tv: Number.isInteger(account.tokenVersion) ? account.tokenVersion : 0,
			type: 'refresh',
			jti,
			fid,
		},
		getRefreshSecret(),
		{
			algorithm: JWT_ALGORITHM,
			expiresIn: expiresInSeconds,
			issuer: JWT_ISSUER,
			audience: JWT_AUDIENCE,
		}
	);

	return {
		token,
		jti,
		familyId: fid,
		expiresAtMs: Date.now() + expiresInSeconds * 1000,
	};
}

export function verifyRefreshToken(token) {
	const payload = jwt.verify(token, getRefreshSecret(), {
		algorithms: [JWT_ALGORITHM],
		issuer: JWT_ISSUER,
		audience: JWT_AUDIENCE,
	});
	if (payload?.type !== 'refresh' || typeof payload?.sub !== 'string') {
		throw new Error('Invalid refresh token payload');
	}
	return payload;
}
