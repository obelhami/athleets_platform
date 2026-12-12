import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';

const CONCURRENT_REFRESH_GRACE_MS = 5000;

// Short-lived (strictly 5-second max TTL) in-memory cache ONLY to coalesce simultaneous
// concurrent refresh requests from multiple tabs. Authoritative revocation & rotation state
// lives persistently in PostgreSQL (`RefreshToken` table).
const ephemeralGraceCache = new Map();

function hashJti(jti) {
	return crypto.createHash('sha256').update(String(jti)).digest('hex');
}

function pruneGraceCache(now = Date.now()) {
	for (const [key, entry] of ephemeralGraceCache.entries()) {
		if (entry.graceExpiresAtMs <= now) {
			ephemeralGraceCache.delete(key);
		}
	}
}

export async function registerRefreshToken({ jti, familyId, userId, expiresAtMs }) {
	if (!jti || !familyId || !userId) return null;

	const expiresAt = new Date(
		typeof expiresAtMs === 'number' && expiresAtMs > Date.now()
			? expiresAtMs
			: Date.now() + 7 * 24 * 60 * 60 * 1000
	);

	return prisma.refreshToken.create({
		data: {
			jtiHash: hashJti(jti),
			familyId,
			userId,
			expiresAt,
		},
	});
}

export async function inspectRefreshToken({ jti, familyId, userId }) {
	if (!jti || !userId) {
		return { status: 'UNKNOWN' };
	}

	const now = new Date();
	const jtiHash = hashJti(jti);

	const record = await prisma.refreshToken.findUnique({
		where: { jtiHash },
	});

	if (!record || record.userId !== userId) {
		return { status: 'UNKNOWN' };
	}

	if (record.revokedAt) {
		return { status: 'REVOKED' };
	}

	const resolvedFamilyId = familyId || record.familyId;
	if (resolvedFamilyId) {
		const revokedInFamily = await prisma.refreshToken.findFirst({
			where: {
				familyId: resolvedFamilyId,
				revokedAt: { not: null },
			},
			select: { id: true },
		});
		if (revokedInFamily) {
			return { status: 'REVOKED' };
		}
	}

	if (record.expiresAt <= now) {
		return { status: 'EXPIRED' };
	}

	if (record.rotatedAt) {
		const elapsedMs = now.getTime() - record.rotatedAt.getTime();
		pruneGraceCache(now.getTime());
		const grace = ephemeralGraceCache.get(jtiHash);

		if (elapsedMs <= CONCURRENT_REFRESH_GRACE_MS && grace && grace.graceExpiresAtMs > now.getTime()) {
			return {
				status: 'GRACE',
				familyId: record.familyId,
				newAccessToken: grace.newAccessToken,
				newRefreshToken: grace.newRefreshToken,
			};
		}

		// Replay of an already-rotated token outside the 5s concurrent grace window:
		// immediately revoke the entire token family persistently in PostgreSQL.
		await revokeRefreshToken({ jti, familyId: record.familyId });
		return { status: 'REUSE_DETECTED' };
	}

	return {
		status: 'ACTIVE',
		record,
	};
}

export async function rotateRefreshToken({
	oldJti,
	newJti,
	familyId,
	userId,
	expiresAtMs,
	newAccessToken,
	newRefreshToken,
}) {
	if (!oldJti || !newJti || !familyId || !userId) return;

	const now = new Date();
	const oldJtiHash = hashJti(oldJti);
	const newJtiHash = hashJti(newJti);
	const expiresAt = new Date(
		typeof expiresAtMs === 'number' && expiresAtMs > Date.now()
			? expiresAtMs
			: Date.now() + 7 * 24 * 60 * 60 * 1000
	);

	await prisma.$transaction(async (tx) => {
		const created = await tx.refreshToken.create({
			data: {
				jtiHash: newJtiHash,
				familyId,
				userId,
				expiresAt,
			},
		});

		await tx.refreshToken.updateMany({
			where: {
				jtiHash: oldJtiHash,
				rotatedAt: null,
			},
			data: {
				rotatedAt: now,
				replacedById: created.id,
			},
		});
	});

	const nowMs = now.getTime();
	pruneGraceCache(nowMs);
	ephemeralGraceCache.set(oldJtiHash, {
		newAccessToken,
		newRefreshToken,
		graceExpiresAtMs: nowMs + CONCURRENT_REFRESH_GRACE_MS,
	});
}

export async function revokeRefreshToken({ jti, familyId }) {
	const now = new Date();
	const conditions = [];

	if (jti) {
		const jtiHash = hashJti(jti);
		ephemeralGraceCache.delete(jtiHash);
		conditions.push({ jtiHash });
	}
	if (familyId) {
		conditions.push({ familyId });
	}

	if (conditions.length === 0) return;

	await prisma.refreshToken.updateMany({
		where: {
			OR: conditions,
			revokedAt: null,
		},
		data: {
			revokedAt: now,
		},
	});
}

export async function revokeAllUserRefreshTokens(userId) {
	if (!userId) return;

	await prisma.refreshToken.updateMany({
		where: {
			userId,
			revokedAt: null,
		},
		data: {
			revokedAt: new Date(),
		},
	});
}
