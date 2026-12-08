const CONCURRENT_REFRESH_GRACE_MS = 5000;

const revokedJtis = new Map();
const revokedFamilies = new Map();
const rotatedJtis = new Map();

function pruneExpiredEntries(now = Date.now()) {
	for (const [key, expiresAtMs] of revokedJtis.entries()) {
		if (expiresAtMs <= now) {
			revokedJtis.delete(key);
		}
	}
	for (const [key, expiresAtMs] of revokedFamilies.entries()) {
		if (expiresAtMs <= now) {
			revokedFamilies.delete(key);
		}
	}
	for (const [key, record] of rotatedJtis.entries()) {
		if (record.expiresAtMs <= now) {
			rotatedJtis.delete(key);
		}
	}
}

export function revokeRefreshToken({ jti, familyId, expiresAtMs }) {
	const now = Date.now();
	pruneExpiredEntries(now);

	const ttl = typeof expiresAtMs === 'number' && expiresAtMs > now
		? expiresAtMs
		: now + 7 * 24 * 60 * 60 * 1000;

	if (jti) {
		revokedJtis.set(jti, ttl);
	}
	if (familyId) {
		revokedFamilies.set(familyId, ttl);
	}
}

export function isRefreshTokenRevoked(jti, familyId) {
	const now = Date.now();
	if (jti) {
		const exp = revokedJtis.get(jti);
		if (exp && exp > now) return true;
	}
	if (familyId) {
		const exp = revokedFamilies.get(familyId);
		if (exp && exp > now) return true;
	}
	return false;
}

export function recordRefreshTokenRotation(oldJti, { familyId, newAccessToken, newRefreshToken, expiresAtMs }) {
	if (!oldJti) return;
	const now = Date.now();
	pruneExpiredEntries(now);

	const ttl = typeof expiresAtMs === 'number' && expiresAtMs > now
		? expiresAtMs
		: now + 7 * 24 * 60 * 60 * 1000;

	rotatedJtis.set(oldJti, {
		rotatedAt: now,
		familyId: familyId || null,
		newAccessToken,
		newRefreshToken,
		expiresAtMs: ttl,
	});
}

export function getRefreshTokenRotationStatus(jti) {
	if (!jti) return null;
	const record = rotatedJtis.get(jti);
	if (!record) return null;

	const now = Date.now();
	if (record.expiresAtMs <= now) {
		rotatedJtis.delete(jti);
		return null;
	}

	const elapsed = now - record.rotatedAt;
	return {
		withinGrace: elapsed <= CONCURRENT_REFRESH_GRACE_MS,
		familyId: record.familyId,
		newAccessToken: record.newAccessToken,
		newRefreshToken: record.newRefreshToken,
		expiresAtMs: record.expiresAtMs,
	};
}
