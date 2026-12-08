import { prisma } from '../lib/prisma.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { sendPasswordResetEmail } from '../services/emailService.js';
import { verifyRefreshToken } from '../utils/jwt.js';
import {
	clearAuthCookies,
	setAccessTokenCookie,
	setAuthCookies,
	setRefreshTokenCookie,
} from '../utils/authCookies.js';
import {
	getRefreshTokenRotationStatus,
	isRefreshTokenRevoked,
	recordRefreshTokenRotation,
	revokeRefreshToken,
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
};

export async function signupFunction(req, res) {
  try {
	// 1. Get the data sent from your frontend form
	const { firstName, lastName, campus, email, phoneNumber } = req.body;

	// 2. Check if any field is empty
    console.log('Received signup data:', { firstName, lastName, campus, email, phoneNumber });
	if (!firstName || !lastName || !campus || !email || !phoneNumber) {
		return res.status(400).json({ message: 'All fields are required' });
	}


	console.log('REQUEST BODY:', req.body);
	// 3. Save the user in your PostgreSQL database
	const newUser = await prisma.bDSTemp.create({
		data: {
			email: email,
			firstName: firstName,
			lastName: lastName,
			campus: campus,
			phoneNumber: phoneNumber
		},
	});

	// 4. Send a success response back
	return res.status(201).json({
	  message: 'Signup successful',
	  user: newUser,
	});
  } catch (error) {
	// 5. If something goes wrong (like a duplicate email), catch it so the server doesn't crash
	return res.status(500).json({ message: 'Something went wrong', error: error.message });
  }
}

export async function login(req, res) {
    try {
        // 1. Extract and validate credentials
        const { email, password } = req.body || {};

        if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({
                message: 'Email and password are required.',
            });
        }

        // 2. Find user in database
        const normalizedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
        });

        // 3. Check user exists and has a passwordHash
        if (!user || !user.passwordHash) {
            return res.status(401).json({
                message: 'Invalid email or password.',
            });
        }

        // 4. Verify password
        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({
                message: 'Invalid email or password.',
            });
        }

        // 5. Check account status
        if (user.status !== 'ACTIVE') {
            return res.status(403).json({
                message: 'Your account is not active.',
            });
        }

        // 6. Issue access and refresh tokens in HTTP-only cookies
        setAuthCookies(res, user, req);

        // 7. Return safe user info without exposing tokens
        return res.status(200).json({
            message: 'Login successful.',
            user: {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                status: user.status,
                campus: user.campus,
                phoneNumber: user.phoneNumber,
                intraId: user.intraId,
                intraLogin: user.intraLogin,
                avatarUrl: user.avatarUrl,
            },
        });
    } catch (error) {
        console.error('Login error:', error);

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

        const tokenExpiresAtMs = typeof payload.exp === 'number' ? payload.exp * 1000 : undefined;

        if (isRefreshTokenRevoked(payload.jti, payload.fid)) {
            clearAuthCookies(res, req);
            return res.status(401).json({
                message: 'Refresh token has been revoked.',
            });
        }

        const rotationStatus = getRefreshTokenRotationStatus(payload.jti);
        if (rotationStatus) {
            if (!rotationStatus.withinGrace) {
                revokeRefreshToken({
                    jti: payload.jti,
                    familyId: payload.fid || rotationStatus.familyId,
                    expiresAtMs: tokenExpiresAtMs || rotationStatus.expiresAtMs,
                });
                clearAuthCookies(res, req);
                return res.status(401).json({
                    message: 'Refresh token reuse detected. Please sign in again.',
                });
            }

            const graceUser = await prisma.user.findUnique({
                where: { id: payload.sub },
                select: AUTH_USER_SELECT,
            });

            if (!graceUser || graceUser.status !== 'ACTIVE') {
                revokeRefreshToken({
                    jti: payload.jti,
                    familyId: payload.fid || rotationStatus.familyId,
                    expiresAtMs: tokenExpiresAtMs,
                });
                clearAuthCookies(res, req);
                return res.status(graceUser ? 403 : 401).json({
                    message: 'Account inactive or not found.',
                });
            }

            setAccessTokenCookie(res, rotationStatus.newAccessToken, req);
            setRefreshTokenCookie(res, rotationStatus.newRefreshToken, req);

            return res.status(200).json({
                message: 'Session refreshed.',
                user: graceUser,
            });
        }

        const user = await prisma.user.findUnique({
            where: { id: payload.sub },
            select: AUTH_USER_SELECT,
        });

        if (!user || user.status !== 'ACTIVE') {
            revokeRefreshToken({
                jti: payload.jti,
                familyId: payload.fid,
                expiresAtMs: tokenExpiresAtMs,
            });
            clearAuthCookies(res, req);
            return res.status(user ? 403 : 401).json({
                message: 'Account inactive or not found.',
            });
        }

        const issued = setAuthCookies(res, user, req, { familyId: payload.fid });
        recordRefreshTokenRotation(payload.jti, {
            familyId: issued.familyId,
            newAccessToken: issued.accessToken,
            newRefreshToken: issued.refreshToken,
            expiresAtMs: Math.max(tokenExpiresAtMs || 0, issued.expiresAtMs),
        });

        return res.status(200).json({
            message: 'Session refreshed.',
            user,
        });
    } catch (error) {
        console.error('Refresh session error:', error);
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
                revokeRefreshToken({
                    jti: payload.jti,
                    familyId: payload.fid,
                    expiresAtMs: typeof payload.exp === 'number' ? payload.exp * 1000 : undefined,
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
        console.error('Logout error:', error);

        return res.status(500).json({
            message: 'Internal server error.',
        });
    }
}

function hashInvitationToken(token) {
    return crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
}

async function resolveValidInvitation(token) {
    const tokenHash = hashInvitationToken(token);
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
            errorMessage: 'This invitation link has already been used. Please sign in or contact the administrator.',
        };
    }

    if (!pendingBDS.invitationExpiresAt || pendingBDS.invitationExpiresAt <= now) {
        return {
            errorStatus: 400,
            errorMessage: 'This invitation link has expired. Please contact the platform administrator.',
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
        console.error('Validate invitation error:', error);
        return res.status(500).json({
            valid: false,
            message: 'Unable to validate invitation link right now.',
        });
    }
}

export async function setPassword(req, res) {
    try {
        const { token, password, confirmPassword } = req.body;

        // 1. Validate request
        if (!token || !password || !confirmPassword) {
            return res.status(400).json({
                message: 'Token, password and confirmation are required.',
            });
        }

        if (typeof token !== 'string' ||
            typeof password !== 'string' ||
            typeof confirmPassword !== 'string') {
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

        // 2-5. Resolve and validate invitation safely
        const resolution = await resolveValidInvitation(normalizedToken);
        if (resolution.errorMessage) {
            return res.status(resolution.errorStatus).json({
                message: resolution.errorMessage,
            });
        }

        const { pendingBDS, tokenHash, now } = resolution;

        // 6. Hash the password
        const passwordHash = await bcrypt.hash(password, 12);

        // 7. Atomically claim invitation and create account
        await prisma.$transaction(async (tx) => {

            // Claim invitation (prevents reuse)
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

            // Create BDS account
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

        // 8. Success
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

        console.error('Set password error:', error);

        return res.status(500).json({
            message: 'Something went wrong while setting your password.',
        });
    }
}



export async function resetPassword(req, res) {
    try {
        const { token, newPassword } = req.body;

        // 1. Validate input
        if (!token || !newPassword) {
            return res.status(400).json({
                message: 'Token and new password are required.',
            });
        }

        if (typeof newPassword !== 'string' || newPassword.length < 8) {
            return res.status(400).json({
                message: 'Password must contain at least 8 characters.',
            });
        }

        if (newPassword.length > 72) {
            return res.status(400).json({
                message: 'Password is too long.',
            });
        }

        // 2. Verify the reset token
        let decoded;
        
        try {
            decoded = jwt.verify(
                token,
                process.env.JWT_PASSWORD_RESET_SECRET,
                {
                    issuer: 'athleets-api',
                    audience: 'athleets-client',
                }
            );
        } catch (error) {
            return res.status(400).json({
                message: 'Invalid or expired password reset link.',
            });
        }
        // 3. Verify token purpose and user ID
        if (
            decoded.purpose !== 'password_reset' ||
            typeof decoded.sub !== 'string'
        ) {
            return res.status(400).json({
                message: 'Invalid or expired password reset link.',
            });
        }

        // 4. Find the existing user
        const user = await prisma.user.findUnique({
            where: {
                id: decoded.sub,
            },
            select: {
                id: true,
                status: true,
            },
        });

        if (!user || user.status !== 'ACTIVE') {
            return res.status(400).json({
                message: 'Invalid or expired password reset link.',
            });
        }

        // 5. Hash the new password
        const passwordHash = await bcrypt.hash(newPassword, 12);

        // 6. Update the existing user's password
        await prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                passwordHash,
            },
        });

        // 7. Return success
        return res.status(200).json({
            message: 'Your password has been reset successfully.',
        });

    } catch (error) {
        console.error('Reset password error:', error);

        return res.status(500).json({
            message: 'Unable to reset your password right now.',
        });
    }
}


// export async function forgotPassword(req, res) {
//     const GENERIC_MESSAGE =
//         'If an account exists with this email, you will receive a password reset link.';

//     let step = 'start';

//     try {
//         step = 'read body';
//         if (!req.body) {
//             console.error('FORGOT PASSWORD ERROR: req.body is undefined. Is express.json() registered before your routes?');
//             return res.status(400).json({
//                 message: 'Please provide a valid email address.',
//             });
//         }

//         const { email } = req.body;

//         step = 'validate input';
//         if (!email || typeof email !== 'string') {
//             return res.status(400).json({
//                 message: 'Please provide a valid email address.',
//             });
//         }

//         step = 'check secret';
//         if (!process.env.JWT_PASSWORD_RESET_SECRET) {
//             console.error('FORGOT PASSWORD ERROR: JWT_PASSWORD_RESET_SECRET is not set');
//             return res.status(500).json({
//                 message: 'Unable to process your request right now.',
//             });
//         }

//         const normalizedEmail = email.trim().toLowerCase();

//         step = 'find user (prisma)';
//         const user = await prisma.user.findUnique({
//             where: { email: normalizedEmail },
//             select: {
//                 id: true,
//                 email: true,
//                 status: true,
//             },
//         });

//         if (!user || user.status !== 'ACTIVE') {
//             return res.status(200).json({ message: GENERIC_MESSAGE });
//         }

//         step = 'sign token';
//         const resetToken = jwt.sign(
//             { purpose: 'password_reset' },
//             process.env.JWT_PASSWORD_RESET_SECRET,
//             {
//                 subject: String(user.id),
//                 expiresIn: '15m',
//                 issuer: 'athleets-api',
//                 audience: 'athleets-client',
//             }
//         );

//         step = 'send email';
//         try {
//             await sendPasswordResetEmail(user.email, resetToken);
//         } catch (emailError) {
//             console.error('PASSWORD RESET EMAIL FAILED:', emailError);
//         }

//         return res.status(200).json({ message: GENERIC_MESSAGE });
//     } catch (error) {
//         console.error(`FORGOT PASSWORD ERROR at step "${step}":`, error);

//         return res.status(500).json({
//             message: 'Unable to process your request right now.',
//         });
//     }
// }

export async function forgotPassword(req, res) {
    console.log('>>> forgotPassword HANDLER CALLED');

    const GENERIC_MESSAGE =
        'If an account exists with this email, you will receive a password reset link.';

    try {
        const { email } = req.body;

        if (!email || typeof email !== 'string') {
            return res.status(400).json({
                message: 'Please provide a valid email address.',
            });
        }

        const user = await prisma.user.findUnique({
            where: { email: email.trim().toLowerCase() },
            select: { id: true, email: true, status: true },
        });

        console.log('>>> USER FOUND:', user);

        if (user && user.status === 'ACTIVE') {
            const token = jwt.sign(
                { purpose: 'password_reset' },
                process.env.JWT_PASSWORD_RESET_SECRET,
                {
                    subject: String(user.id),
                    expiresIn: '15m',
                    issuer: 'athleets-api',
                    audience: 'athleets-client',
                }
            );

            console.log('>>> TOKEN:', token);
            console.log(
                '>>> RESET LINK:',
                `${process.env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`
            );

            try {
                await sendPasswordResetEmail(user.email, token);
            } catch (emailError) {
                console.error('Password reset email failed:', emailError);
            }
        }

        return res.status(200).json({ message: GENERIC_MESSAGE });
    } catch (error) {
        console.error('Forgot password error:', error);
        return res.status(500).json({
            message: 'Unable to process your request right now.',
        });
    }
}