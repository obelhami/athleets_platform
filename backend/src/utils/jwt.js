import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';

export function signAccessToken(account) {
	return jwt.sign(
		{
			sub: account.id,
			role: account.role,
			campus: account.campus ?? null,
		},
		ACCESS_SECRET,
		{ expiresIn: ACCESS_EXPIRES_IN }
	);
}

export function verifyAccessToken(token) {
	return jwt.verify(token, ACCESS_SECRET);
}