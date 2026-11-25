import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

export function signAccessToken(user) {
	return jwt.sign(
		{
			sub: user.id,
			role: user.role,
			campusId: user.campusId,
		},
		ACCESS_SECRET,
		{ expiresIn: ACCESS_EXPIRES_IN }
	);
}

export function verifyAccessToken(token) {
	return jwt.verify(token, ACCESS_SECRET);
}