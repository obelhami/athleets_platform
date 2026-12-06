import { prisma } from '../lib/prisma.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';
import { sendPasswordResetEmail } from '../services/emailService.js';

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
        // 1. Extract credentials
        const { email, password } = req.body;

        // 2. Validate request
        if (!email || !password) {
            return res.status(400).json({
                message: 'Email and password are required.',
            });
        }

        // 3. Find user in database
const normalizedEmail = email.trim().toLowerCase();

const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
});

console.log('Submitted email:', normalizedEmail);
console.log('User found:', !!user);

        // 4. Check if user exists
        if (!user) {
			return res.status(401).json({
				message: 'Invalid email or password.',
            });
        }
		
		console.log("here ---->>>>>>>>>>");
        // 5. Check password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: 'Invalid email or password.',
            });
        }

        // 6. Check account status
        if (user.status !== 'ACTIVE') {
            return res.status(403).json({
                message: 'Your account is not active.',
            });
        }

        // 7. Generate access token
        const accessToken = jwt.sign(
            {
                role: user.role,
            },
            process.env.JWT_ACCESS_SECRET,
            {
                subject: user.id,
                expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '60m',
                issuer: 'athleets-api',
                audience: 'athleets-client',
            }
        );

        // 8. Generate refresh token
        const refreshToken = crypto.randomBytes(64).toString('hex');

        // 9. Hash refresh token
        const refreshTokenHash = createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        // 10. Calculate refresh token expiration
        const refreshTokenExpiresAt = new Date();

        refreshTokenExpiresAt.setDate(
            refreshTokenExpiresAt.getDate() + 7
        );

        // TODO: Persist refreshTokenHash and refreshTokenExpiresAt
        // in your AuthToken table before returning the tokens.

        // 11. Return response
        return res.status(200).json({
            message: 'Login successful.',
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
            },
        });

    } catch (error) {
        console.error('Login error:', error);

        return res.status(500).json({
            message: 'Internal server error.',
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

        if (password.length < 8) {
            return res.status(400).json({
                message: 'Password must contain at least 8 characters.',
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: 'Passwords do not match.',
            });
        }

        // 2. Hash the received invitation token
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const now = new Date();

        // 3. Find the pending BDS invitation
        const pendingBDS = await prisma.bDSTemp.findUnique({
            where: {
                invitationTokenHash: tokenHash,
            },
        });

        // 4. Validate invitation
        if (
            !pendingBDS ||
            pendingBDS.invitationUsedAt !== null ||
            !pendingBDS.invitationExpiresAt ||
            pendingBDS.invitationExpiresAt <= now
        ) {
            return res.status(400).json({
                message: 'Invalid or expired invitation link.',
            });
        }

        // 5. Check if an account already exists
        const existingUser = await prisma.user.findUnique({
            where: {
                email: pendingBDS.email,
            },
        });

        if (existingUser) {
            return res.status(409).json({
                message: 'An account already exists for this email.',
            });
        }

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