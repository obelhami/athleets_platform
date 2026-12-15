import { prisma } from '../lib/prisma.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { sendPasswordResetEmail } from '../services/emailService.js';
import { verifyRefreshToken } from '../utils/jwt.js';
import { generateInvitationToken } from '../utils/token.js';
import {
	clearAuthCookies,
	setAccessTokenCookie,
	setAuthCookies,
	setRefreshTokenCookie,
} from '../utils/authCookies.js';
import {
	inspectRefreshToken,
	registerRefreshToken,
	revokeAllUserRefreshTokens,
	revokeRefreshToken,
	rotateRefreshToken,
} from '../utils/refreshTokenStore.js';

const AUTH_USER_SELECT = {
	id: true,
	email: true,
	firstName: true,
	lastName: true,
	role: true,
	status: true,
	campus: true,
	phoneNumber: true,
	intraId: true,
	intraLogin: true,
	avatarUrl: true,
	tokenVersion: true,
};

const ALLOWED_CAMPUSES = new Set(['Khouribga', 'Benguerir', 'Tetouan', 'Rabat']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(?:0\d{9}|\+212\d{9})$/;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

// Precomputed valid bcrypt cost-12 hash used for constant-time comparison when an account is absent
const DUMMY_BCRYPT_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO1rW9v3rN8k3O5o8J8bK7M6L2x8tV9Ke';

function stripInternalUserFields(user) {
	if (!user) return null;
	const { tokenVersion: _tv, passwordHash: _ph, ...safe } = user;
	return safe;
}

function hashToken(token) {
	return crypto.createHash('sha256').update(token).digest('hex');
}

export async function signupFunction(req, res) {
	try {
		const { firstName, lastName, campus, email, phoneNumber } = req.body || {};

		if (
			typeof firstName !== 'string' ||
			typeof lastName !== 'string' ||
			typeof campus !== 'string' ||
			typeof email !== 'string' ||
			typeof phoneNumber !== 'string'
		) {
			return res.status(400).json({ message: 'All fields are required and must be valid text.' });
		}

		const cleanFirstName = firstName.trim();
		const cleanLastName = lastName.trim();
		const cleanCampus = campus.trim();
		const cleanEmail = email.trim().toLowerCase();
		const cleanPhone = phoneNumber.trim();

		if (
			cleanFirstName.length < 2 ||
			cleanFirstName.length > 60 ||
			cleanLastName.length < 2 ||
			cleanLastName.length > 60
		) {
			return res.status(400).json({
				message: 'First name and last name must be between 2 and 60 characters.',
			});
		}

		if (!ALLOWED_CAMPUSES.has(cleanCampus)) {
			return res.status(400).json({
				message: 'Please select a valid 1337 campus.',
			});
		}

		if (cleanEmail.length > 160 || !EMAIL_REGEX.test(cleanEmail)) {
			return res.status(400).json({
				message: 'Please provide a valid email address.',
			});
		}

		if (!PHONE_REGEX.test(cleanPhone)) {
			return res.status(400).json({
				message: 'Please provide a valid phone number.',
			});
		}

		const newRequest = await prisma.bDSTemp.create({
			data: {
				email: cleanEmail,
				firstName: cleanFirstName,
				lastName: cleanLastName,
				campus: cleanCampus,
				phoneNumber: cleanPhone,
			},
			select: {
				id: true,
				firstName: true,
				lastName: true,
				campus: true,
				email: true,
				createdAt: true,
			},
		});

		return res.status(201).json({
			message: 'Registration request submitted successfully.',
			user: newRequest,
		});
	} catch (error) {
		if (error?.code === 'P2002') {
			return res.status(409).json({
				message: 'A registration request for this email already exists.',
			});
		}
		console.error('Signup error:', error?.message || error);
		return res.status(500).json({
			message: 'Unable to process registration request right now.',
		});
	}
}

export async function login(req, res) {
	try {
		const { email, password } = req.body || {};

		if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
			return res.status(400).json({
				message: 'Email and password are required.',
			});
		}

		const normalizedEmail = email.trim().toLowerCase();
		if (normalizedEmail.length > 160 || password.length > 72) {
			return res.status(401).json({
				message: 'Invalid email or password.',
			});
		}

		const user = await prisma.user.findUnique({
			where: { email: normalizedEmail },
		});

		// Perform constant-time bcrypt comparison even when the account does not exist
		const hashToCompare = user?.passwordHash || DUMMY_BCRYPT_HASH;
		const isPasswordValid = await bcrypt.compare(password, hashToCompare);

		if (!user || !user.passwordHash || !isPasswordValid || user.status !== 'ACTIVE') {
			return res.status(401).json({
				message: 'Invalid email or password.',
			});
		}

		const issued = setAuthCookies(res, user, req);
		await registerRefreshToken({
			jti: issued.jti,
			familyId: issued.familyId,
			userId: user.id,
			expiresAtMs: issued.expiresAtMs,
		});

		return res.status(200).json({
			message: 'Login successful.',
			user: stripInternalUserFields(user),
		});
	} catch (error) {
		console.error('Login error:', error?.message || error);
		return res.status(500).json({
			message: 'Internal server error.',
		});
	}
}

export async function refreshSession(req, res) {
	try {
		const refreshToken = req.cookies?.refresh_token;

		if (!refreshToken) {
			return res.status(401).json({
				message: 'Authentication required.',
			});
		}

		let payload;
		try {
			payload = verifyRefreshToken(refreshToken);
		} catch {
			clearAuthCookies(res, req);
			return res.status(401).json({
				message: 'Invalid or expired refresh token.',
			});
		}

		const inspection = await inspectRefreshToken({
			jti: payload.jti,
			familyId: payload.fid,
			userId: payload.sub,
		});

		if (inspection.status === 'REVOKED' || inspection.status === 'UNKNOWN' || inspection.status === 'EXPIRED') {
			clearAuthCookies(res, req);
			return res.status(401).json({
				message: 'Refresh token has been revoked or expired.',
			});
		}

		if (inspection.status === 'REUSE_DETECTED') {
			clearAuthCookies(res, req);
			return res.status(401).json({
				message: 'Refresh token reuse detected. Please sign in again.',
			});
		}

		const user = await prisma.user.findUnique({
			where: { id: payload.sub },
			select: AUTH_USER_SELECT,
		});

		const tokenVersion = Number.isInteger(payload.tv) ? payload.tv : 0;
		if (!user || user.status !== 'ACTIVE' || tokenVersion !== user.tokenVersion) {
			await revokeRefreshToken({
				jti: payload.jti,
				familyId: payload.fid || inspection.familyId,
			});
			clearAuthCookies(res, req);
			return res.status(user && user.status !== 'ACTIVE' ? 403 : 401).json({
				message: 'Account inactive or session invalidated.',
			});
		}

		if (inspection.status === 'GRACE') {
			setAccessTokenCookie(res, inspection.newAccessToken, req);
			setRefreshTokenCookie(res, inspection.newRefreshToken, req);

			return res.status(200).json({
				message: 'Session refreshed.',
				user: stripInternalUserFields(user),
			});
		}

		const issued = setAuthCookies(res, user, req, { familyId: payload.fid });
		await rotateRefreshToken({
			oldJti: payload.jti,
			newJti: issued.jti,
			familyId: issued.familyId,
			userId: user.id,
			expiresAtMs: issued.expiresAtMs,
			newAccessToken: issued.accessToken,
			newRefreshToken: issued.refreshToken,
		});

		return res.status(200).json({
			message: 'Session refreshed.',
			user: stripInternalUserFields(user),
		});
	} catch (error) {
		console.error('Refresh session error:', error?.message || error);
		return res.status(500).json({
			message: 'Internal server error.',
		});
	}
}

export async function logout(req, res) {
	try {
		const refreshToken = req.cookies?.refresh_token;
		if (refreshToken) {
			try {
				const payload = verifyRefreshToken(refreshToken);
				await revokeRefreshToken({
					jti: payload.jti,
					familyId: payload.fid,
				});
			} catch {
				// Token already invalid or expired; proceed with clearing cookies
			}
		}

		clearAuthCookies(res, req);

		return res.status(200).json({
			message: 'Logged out successfully.',
		});
	} catch (error) {
		console.error('Logout error:', error?.message || error);
		return res.status(500).json({
			message: 'Internal server error.',
		});
	}
}

async function resolveValidInvitation(token) {
	const tokenHash = hashToken(token);
	const now = new Date();

	const pendingBDS = await prisma.bDSTemp.findUnique({
		where: {
			invitationTokenHash: tokenHash,
		},
		select: {
			id: true,
			email: true,
			firstName: true,
			lastName: true,
			campus: true,
			phoneNumber: true,
			invitationUsedAt: true,
			invitationExpiresAt: true,
		},
	});

	if (!pendingBDS) {
		return { errorStatus: 400, errorMessage: 'Invalid or expired invitation link.' };
	}

	if (pendingBDS.invitationUsedAt !== null) {
		return {
			errorStatus: 400,
			errorMessage:
				'This invitation link has already been used. Please sign in or contact the administrator.',
		};
	}

	if (!pendingBDS.invitationExpiresAt || pendingBDS.invitationExpiresAt <= now) {
		return {
			errorStatus: 400,
			errorMessage:
				'This invitation link has expired. Please contact the platform administrator.',
		};
	}

	const existingUser = await prisma.user.findUnique({
		where: {
			email: pendingBDS.email,
		},
		select: { id: true },
	});

	if (existingUser) {
		return {
			errorStatus: 409,
			errorMessage: 'An account already exists for this email.',
		};
	}

	return { pendingBDS, tokenHash, now };
}

export async function validateInvitationToken(req, res) {
	try {
		const { token } = req.query;

		if (!token || typeof token !== 'string' || !token.trim()) {
			return res.status(400).json({
				valid: false,
				message: 'Missing invitation token.',
			});
		}

		const resolution = await resolveValidInvitation(token.trim());
		if (resolution.errorMessage) {
			return res.status(resolution.errorStatus).json({
				valid: false,
				message: resolution.errorMessage,
			});
		}

		const { pendingBDS } = resolution;

		return res.status(200).json({
			valid: true,
			invitation: {
				firstName: pendingBDS.firstName,
				lastName: pendingBDS.lastName,
				email: pendingBDS.email,
				campus: pendingBDS.campus,
				expiresAt: pendingBDS.invitationExpiresAt,
			},
		});
	} catch (error) {
		console.error('Validate invitation error:', error?.message || error);
		return res.status(500).json({
			valid: false,
			message: 'Unable to validate invitation link right now.',
		});
	}
}

export async function setPassword(req, res) {
	try {
		const { token, password, confirmPassword } = req.body || {};

		if (!token || !password || !confirmPassword) {
			return res.status(400).json({
				message: 'Token, password and confirmation are required.',
			});
		}

		if (
			typeof token !== 'string' ||
			typeof password !== 'string' ||
			typeof confirmPassword !== 'string'
		) {
			return res.status(400).json({
				message: 'Invalid request data.',
			});
		}

		const normalizedToken = token.trim();
		if (!normalizedToken) {
			return res.status(400).json({
				message: 'Invalid or expired invitation link.',
			});
		}

		if (password.length < 8) {
			return res.status(400).json({
				message: 'Password must contain at least 8 characters.',
			});
		}

		if (password.length > 72) {
			return res.status(400).json({
				message: 'Password must not exceed 72 characters.',
			});
		}

		if (password !== confirmPassword) {
			return res.status(400).json({
				message: 'Passwords do not match.',
			});
		}

		const resolution = await resolveValidInvitation(normalizedToken);
		if (resolution.errorMessage) {
			return res.status(resolution.errorStatus).json({
				message: resolution.errorMessage,
			});
		}

		const { pendingBDS, tokenHash, now } = resolution;
		const passwordHash = await bcrypt.hash(password, 12);

		await prisma.$transaction(async (tx) => {
			const claimedToken = await tx.bDSTemp.updateMany({
				where: {
					id: pendingBDS.id,
					invitationTokenHash: tokenHash,
					invitationUsedAt: null,
					invitationExpiresAt: {
						gt: now,
					},
				},
				data: {
					invitationUsedAt: now,
				},
			});

			if (claimedToken.count !== 1) {
				throw new Error('INVALID_OR_USED_TOKEN');
			}

			await tx.user.create({
				data: {
					email: pendingBDS.email,
					firstName: pendingBDS.firstName,
					lastName: pendingBDS.lastName,
					campus: pendingBDS.campus,
					phoneNumber: pendingBDS.phoneNumber,
					passwordHash,
					role: 'BDS',
					status: 'ACTIVE',
				},
			});
		});

		return res.status(200).json({
			message: 'Password created successfully. You can now log in.',
		});
	} catch (error) {
		if (error.message === 'INVALID_OR_USED_TOKEN') {
			return res.status(400).json({
				message: 'Invalid or expired invitation link.',
			});
		}

		if (error.code === 'P2002') {
			return res.status(409).json({
				message: 'An account already exists for this email.',
			});
		}

		console.error('Set password error:', error?.message || error);
		return res.status(500).json({
			message: 'Something went wrong while setting your password.',
		});
	}
}

export async function resetPassword(req, res) {
	try {
		const { token, newPassword } = req.body || {};

		if (!token || !newPassword || typeof token !== 'string' || typeof newPassword !== 'string') {
			return res.status(400).json({
				message: 'Token and new password are required.',
			});
		}

		const normalizedToken = token.trim();
		if (!normalizedToken || normalizedToken.length > 256) {
			return res.status(400).json({
				message: 'Invalid or expired password reset link.',
			});
		}

		if (newPassword.length < 8) {
			return res.status(400).json({
				message: 'Password must contain at least 8 characters.',
			});
		}

		if (newPassword.length > 72) {
			return res.status(400).json({
				message: 'Password is too long.',
			});
		}

		const tokenHash = hashToken(normalizedToken);
		const now = new Date();

		const resetRecord = await prisma.passwordResetToken.findUnique({
			where: { tokenHash },
			include: {
				user: {
					select: {
						id: true,
						status: true,
					},
				},
			},
		});

		if (
			!resetRecord ||
			resetRecord.usedAt !== null ||
			resetRecord.expiresAt <= now ||
			!resetRecord.user ||
			resetRecord.user.status !== 'ACTIVE'
		) {
			return res.status(400).json({
				message: 'Invalid or expired password reset link.',
			});
		}

		const passwordHash = await bcrypt.hash(newPassword, 12);

		await prisma.$transaction(async (tx) => {
			// Atomically claim the single-use reset token (prevents replay / race conditions)
			const claimed = await tx.passwordResetToken.updateMany({
				where: {
					id: resetRecord.id,
					tokenHash,
					usedAt: null,
					expiresAt: { gt: now },
				},
				data: {
					usedAt: now,
				},
			});

			if (claimed.count !== 1) {
				throw new Error('INVALID_OR_USED_RESET_TOKEN');
			}

			// Invalidate any other outstanding reset tokens for this user
			await tx.passwordResetToken.updateMany({
				where: {
					userId: resetRecord.user.id,
					usedAt: null,
				},
				data: {
					usedAt: now,
				},
			});

			// Update password and increment tokenVersion to immediately revoke all active access JWTs
			await tx.user.update({
				where: { id: resetRecord.user.id },
				data: {
					passwordHash,
					tokenVersion: { increment: 1 },
				},
			});

			// Revoke all persisted refresh tokens for this user
			await tx.refreshToken.updateMany({
				where: {
					userId: resetRecord.user.id,
					revokedAt: null,
				},
				data: {
					revokedAt: now,
				},
			});
		});

		clearAuthCookies(res, req);

		return res.status(200).json({
			message: 'Your password has been reset successfully.',
		});
	} catch (error) {
		if (error.message === 'INVALID_OR_USED_RESET_TOKEN') {
			return res.status(400).json({
				message: 'Invalid or expired password reset link.',
			});
		}

		console.error('Reset password error:', error?.message || error);
		return res.status(500).json({
			message: 'Unable to reset your password right now.',
		});
	}
}

export async function forgotPassword(req, res) {
	const GENERIC_MESSAGE =
		'If an account exists with this email, you will receive a password reset link.';

	try {
		const { email } = req.body || {};

		if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
			return res.status(400).json({
				message: 'Please provide a valid email address.',
			});
		}

		const normalizedEmail = email.trim().toLowerCase();
		const user = await prisma.user.findUnique({
			where: { email: normalizedEmail },
			select: { id: true, email: true, status: true },
		});

		if (user && user.status === 'ACTIVE') {
			const { token, tokenHash } = generateInvitationToken();
			const now = new Date();
			const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

			await prisma.$transaction(async (tx) => {
				await tx.passwordResetToken.updateMany({
					where: { userId: user.id, usedAt: null },
					data: { usedAt: now },
				});

				await tx.passwordResetToken.create({
					data: {
						tokenHash,
						userId: user.id,
						expiresAt,
					},
				});
			});

			// Dispatch email asynchronously so HTTP response time does not reveal account existence
			sendPasswordResetEmail(user.email, token).catch((emailError) => {
				console.error('Password reset email failed:', emailError?.message || emailError);
			});
		}

		return res.status(200).json({ message: GENERIC_MESSAGE });
	} catch (error) {
		console.error('Forgot password error:', error?.message || error);
		return res.status(500).json({
			message: 'Unable to process your request right now.',
		});
	}
}

export { revokeAllUserRefreshTokens };
