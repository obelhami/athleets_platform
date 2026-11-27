import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { signAccessToken } from '../utils/jwt.js';

const FT_ME_URL = 'https://api.intra.42.fr/v2/me';
const FT_TOKEN_URL = 'https://api.intra.42.fr/oauth/token';
const FT_AUTH_URL = 'https://api.intra.42.fr/oauth/authorize';

export function redirectTo42(req, res) {
	const state = crypto.randomBytes(16).toString('hex');

	res.cookie('oauth_state', state, {
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: 10 * 60 * 1000, // 10 minutes
	});

	const params = new URLSearchParams({
		client_id: process.env.FT_CLIENT_ID,
		redirect_uri: process.env.FT_REDIRECT_URI,
		response_type: 'code',
		scope: 'public',
		state,
	});

	res.redirect(`${FT_AUTH_URL}?${params.toString()}`);
}

export async function handle42Callback(req, res) {
	try {
		const { code, state } = req.query;
		const savedState = req.cookies?.oauth_state;

		if (!code || !state || state !== savedState) {
			return res.status(400).json({ message: 'Invalid OAuth state or missing code' });
		}

		res.clearCookie('oauth_state');

		// 1. Exchange authorization code for 42 access token
		const tokenRes = await fetch(FT_TOKEN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				grant_type: 'authorization_code',
				client_id: process.env.FT_CLIENT_ID,
				client_secret: process.env.FT_CLIENT_SECRET,
				code,
				redirect_uri: process.env.FT_REDIRECT_URI,
			}),
		});

		if (!tokenRes.ok) {
			const errBody = await tokenRes.text();
			return res.status(401).json({ message: 'Failed to exchange 42 code', details: errBody });
		}

		const { access_token: ftAccessToken } = await tokenRes.json();

		// 2. Fetch student profile from 42 API
		const meRes = await fetch(FT_ME_URL, {
			headers: { Authorization: `Bearer ${ftAccessToken}` },
		});

		if (!meRes.ok) {
			return res.status(401).json({ message: 'Failed to fetch 42 profile' });
		}

		const profile = await meRes.json();

		// 3. Resolve the student's primary 42 campus against your Campus table
		const primaryCampusUser =
		profile.campus_users?.find((cu) => cu.is_primary) || profile.campus_users?.[0];
		const ftCampus = profile.campus?.find((c) => c.id === primaryCampusUser?.campus_id);

		if (!ftCampus) {
			return res.status(403).json({ message: 'No 42 campus associated with this account' });
		}

		const dbCampus = await prisma.campus.findFirst({
			where: { name: { equals: ftCampus.name, mode: 'insensitive' } },
		});

		if (!dbCampus) {
			return res.status(403).json({
				message: `Campus "${ftCampus.name}" is not supported on this platform`,
			});
		}

		// 4. Upsert User (never overwrite role if already promoted to CAPTAIN)
		const avatarUrl = profile.image?.versions?.medium || profile.image?.link || null;

		const user = await prisma.user.upsert({
			where: { intraId: profile.id },
			update: {
				email: profile.email,
				firstName: profile.first_name,
				lastName: profile.last_name,
				intraLogin: profile.login,
				avatarUrl,
				campusId: dbCampus.id,
			},
			create: {
				email: profile.email,
				firstName: profile.first_name,
				lastName: profile.last_name,
				role: 'PLAYER',
				status: 'ACTIVE',
				intraId: profile.id,
				intraLogin: profile.login,
				avatarUrl,
				campusId: dbCampus.id,
			},
			include: {
				campus: { select: { id: true, name: true } },
			},
		});

		// 5. Issue platform JWT (cookie + JSON response for Postman testing)
		const accessToken = signAccessToken(user);

		res.cookie('access_token', accessToken, {
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 15 * 60 * 1000,
		});
		console.log('here ===> ', user);
		return res.status(200).json({
			message: 'Authenticated via 42 Intra',
			accessToken,
			user: {
				id: user.id,
				email: user.email,
				firstName: user.firstName,
				lastName: user.lastName,
				intraLogin: user.intraLogin,
				role: user.role,
				campus: user.campus,
				avatarUrl: user.avatarUrl,
			},
		});
	} catch (error) {
		console.error('42 OAuth callback error:', error);
		return res.status(500).json({ message: 'Internal server error during 42 authentication' });
	}
}