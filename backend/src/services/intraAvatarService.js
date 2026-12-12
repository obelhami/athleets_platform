const FT_TOKEN_URL = 'https://api.intra.42.fr/oauth/token';
const ALLOWED_AVATAR_HOST = 'cdn.intra.42.fr';
const IMAGE_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHED_IMAGES = 120;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

let cachedToken = null;
let cachedTokenExpiresAt = 0;
let inFlightTokenPromise = null;

const avatarCache = new Map();

export function isAllowedIntraAvatarUrl(rawUrl) {
	if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
	try {
		const parsed = new URL(rawUrl.trim());
		return parsed.protocol === 'https:' && parsed.hostname === ALLOWED_AVATAR_HOST;
	} catch {
		return false;
	}
}

async function requestFreshAppToken() {
	if (!process.env.FT_CLIENT_ID || !process.env.FT_CLIENT_SECRET) {
		throw new Error('42 OAuth client credentials are not configured on the server.');
	}

	const res = await fetch(FT_TOKEN_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			grant_type: 'client_credentials',
			client_id: process.env.FT_CLIENT_ID,
			client_secret: process.env.FT_CLIENT_SECRET,
		}),
	});

	if (!res.ok) {
		throw new Error(`42 OAuth app token request failed with status ${res.status}.`);
	}

	const data = await res.json().catch(() => null);
	if (!data?.access_token) {
		throw new Error('42 OAuth app token response did not contain an access_token.');
	}

	const expiresInSec = Number(data.expires_in) || 7200;
	cachedToken = data.access_token;
	cachedTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;
	return cachedToken;
}

async function getIntraAppAccessToken(forceRefresh = false) {
	if (!forceRefresh && cachedToken && Date.now() < cachedTokenExpiresAt) {
		return cachedToken;
	}

	if (forceRefresh) {
		cachedToken = null;
		cachedTokenExpiresAt = 0;
	}

	if (!inFlightTokenPromise) {
		inFlightTokenPromise = requestFreshAppToken().finally(() => {
			inFlightTokenPromise = null;
		});
	}

	return inFlightTokenPromise;
}

function getCachedAvatar(url) {
	const entry = avatarCache.get(url);
	if (!entry) return null;
	if (Date.now() > entry.expiresAt) {
		avatarCache.delete(url);
		return null;
	}
	return entry;
}

function setCachedAvatar(url, payload) {
	if (avatarCache.size >= MAX_CACHED_IMAGES) {
		const oldestKey = avatarCache.keys().next().value;
		if (oldestKey) avatarCache.delete(oldestKey);
	}
	avatarCache.set(url, {
		...payload,
		expiresAt: Date.now() + IMAGE_CACHE_TTL_MS,
	});
}

async function downloadWithToken(avatarUrl, token) {
	return fetch(avatarUrl, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'image/*',
		},
		redirect: 'follow',
	});
}

/**
 * Downloads a verified 42 Intra CDN avatar server-side using the official 42 API
 * client_credentials OAuth token. Never exposes tokens or secrets to clients.
 */
export async function fetchIntraAvatarImage(avatarUrl) {
	if (!isAllowedIntraAvatarUrl(avatarUrl)) {
		return null;
	}

	const normalizedUrl = avatarUrl.trim();
	const cached = getCachedAvatar(normalizedUrl);
	if (cached) {
		return { buffer: cached.buffer, contentType: cached.contentType };
	}

	let token = await getIntraAppAccessToken(false);
	let upstream = await downloadWithToken(normalizedUrl, token);

	if (upstream.status === 401 || upstream.status === 403) {
		token = await getIntraAppAccessToken(true);
		upstream = await downloadWithToken(normalizedUrl, token);
	}

	if (!upstream.ok) {
		return null;
	}

	const rawContentType = upstream.headers.get('content-type') || '';
	const contentType = rawContentType.split(';')[0].trim().toLowerCase();
	if (!contentType.startsWith('image/')) {
		return null;
	}

	const arrayBuffer = await upstream.arrayBuffer();
	const buffer = Buffer.from(arrayBuffer);
	if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
		return null;
	}

	setCachedAvatar(normalizedUrl, { buffer, contentType });
	return { buffer, contentType };
}
