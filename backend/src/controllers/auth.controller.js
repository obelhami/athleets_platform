import { prisma } from '../lib/prisma.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';

export async function signupFunction(req, res) {
  try {
	// 1. Get the data sent from your frontend form
	const { firstName, lastName, campus, email, phone } = req.body;

	// 2. Check if any field is empty
	if (!firstName || !lastName || !campus || !email || !phone) {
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
			phoneNumber: phone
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

const user = await prisma.bDS.findUnique({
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
                expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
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
        message: 'Token and password are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

	if (password !== confirmPassword )
	{
		return res.status(400).json({
			message: 'confirm password must match the password',
		})
	}

    // 2. Hash the received invitation token

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const now = new Date();

    // 3. Find the invitation token
    const authToken = await prisma.authToken.findUnique({
      where: { tokenHash },
      include: {
        user: true,
        bds: true,
      },
    });

    if (
      !authToken ||
      authToken.type !== 'SET_PASSWORD' ||
      authToken.usedAt ||
      authToken.expiresAt <= now
    ) {
      return res.status(400).json({
        message: 'Invalid or expired invitation link.',
      });
    }

    // 4. Identify the account
    const account = authToken.user || authToken.bds;

    if (!account) {
      return res.status(400).json({
        message: 'No account is associated with this invitation.',
      });
    }

    if (account.status === 'SUSPENDED') {
      return res.status(403).json({
        message: 'This account is suspended.',
      });
    }

    // 5. Hash the new password
    const passwordHash = await bcrypt.hash(password, 12);

    // 6. Update account and invalidate token atomically
    await prisma.$transaction(async (tx) => {
      const claimedToken = await tx.authToken.updateMany({
        where: {
          id: authToken.id,
          usedAt: null,
          expiresAt: { gt: now },
          type: 'SET_PASSWORD',
        },
        data: {
          usedAt: now,
        },
      });

      if (claimedToken.count !== 1) {
        throw new Error('INVALID_OR_USED_TOKEN');
      }

      if (authToken.userId) {
        await tx.user.update({
          where: { id: authToken.userId },
          data: {
            passwordHash,
            status: 'ACTIVE',
          },
        });
      } else if (authToken.bdsId) {
        await tx.bDS.update({
          where: { id: authToken.bdsId },
          data: {
            passwordHash,
            status: 'ACTIVE',
          },
        });
      } else {
        throw new Error('ACCOUNT_NOT_FOUND');
      }
    });

    // 7. Success
    return res.status(200).json({
      message: 'Password created successfully. You can now log in.',
    });

  } catch (error) {
    if (error.message === 'INVALID_OR_USED_TOKEN') {
      return res.status(400).json({
        message: 'Invalid or expired invitation link.',
      });
    }

    console.error('Set password error:', error);

    return res.status(500).json({
      message: 'Something went wrong while setting your password.',
    });
  }
}
