import { prisma } from '../lib/prisma.js';
import { verifyAccessToken } from '../utils/jwt.js';

export async function authenticate(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        const token =
            authHeader && authHeader.startsWith('Bearer ')
                ? authHeader.split(' ')[1]
                : req.cookies?.access_token;

        if (!token) {
            return res.status(401).json({
                message: 'Authentication required.',
                code: 'AUTH_REQUIRED',
            });
        }

        const payload = verifyAccessToken(token);

        const user = await prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                status: true,
                phoneNumber: true,
                intraId: true,
                intraLogin: true,
                avatarUrl: true,
                campus: true,
            },
        });

        if (!user || user.status !== 'ACTIVE') {
            return res.status(403).json({
                message: 'Account inactive or not found.',
            });
        }

        req.user = user;
        return next();
    } catch (error) {
        if (error?.name === 'TokenExpiredError') {
            return res.status(401).json({
                message: 'Access token expired.',
                code: 'TOKEN_EXPIRED',
            });
        }

        console.error('Authentication error:', error?.message || error);
        return res.status(401).json({
            message: 'Invalid or expired token.',
            code: 'INVALID_TOKEN',
        });
    }
}

export function authorize(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: 'Authentication required.',
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: 'You do not have permission to perform this action.',
            });
        }

        return next();
    };
}
