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
			return res.status(401).json({ message: 'Authentication required' });
		}

		const payload = verifyAccessToken(token);

		if (payload.role === 'BDS') {
			const bds = await prisma.bDS.findUnique({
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
				return res.status(403).json({ message: 'Account inactive or not found' });
			}

			console.log('Authenticated BDS user:', bds);
			req.user = {
				...bds,
				role: 'BDS',
			};
			return next();
		}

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
			return res.status(403).json({ message: 'Account inactive or not found' });
		}

		req.user = user;
		next();
	} catch {
		return res.status(401).json({ message: 'Invalid or expired token' });
	}
}

export function authorize(...allowedRoles) {
	return (req, res, next) => {
		if (!req.user || !allowedRoles.includes(req.user.role)) {
			return res.status(403).json({ message: 'Insufficient permissions' });
		}
		next();
	};
}