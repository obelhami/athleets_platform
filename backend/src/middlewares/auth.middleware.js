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
            });
        }

        const payload = verifyAccessToken(token);

        // BDS authentication
        if (payload.role === 'BDS') {
            console.log('Payload:', payload.sub); // Debugging line to check the payload
            const bds = await prisma.user.findUnique({
                where: { id: payload.sub },
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    phoneNumber: true,
                    campus: true,
                    status: true,
                },
            });

            if (!bds || bds.status !== 'ACTIVE') {
                return res.status(403).json({
                    message: 'Account inactive or not found.',
                });
            }

            req.user = {
                ...bds,
                role: 'BDS',
            };

            return next();
        }

        // Regular user authentication
        const user = await prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                status: true,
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
        next();

    } catch (error) {
        console.error('Authentication error:', error);
        return res.status(401).json({
            message: 'Invalid or expired token.',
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

        next();
    };
}
