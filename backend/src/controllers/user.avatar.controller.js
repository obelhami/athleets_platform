import { prisma } from '../lib/prisma.js';
import {
	fetchIntraAvatarImage,
	isAllowedIntraAvatarUrl,
} from '../services/intraAvatarService.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/users/:userId/avatar
 * Streams a user's stored 42 Intra CDN avatar to authorized authenticated users.
 * Strictly fetches only the target user's stored https://cdn.intra.42.fr URL from the DB
 * using the server-side 42 OAuth client_credentials integration (never accepts arbitrary URLs
 * and never exposes OAuth tokens or secrets).
 */
export async function getUserAvatar(req, res) {
	try {
		const { userId } = req.params;
		if (!userId || typeof userId !== 'string' || !UUID_REGEX.test(userId.trim())) {
			return res.status(400).json({ message: 'Invalid user ID.' });
		}

		const targetUser = await prisma.user.findUnique({
			where: { id: userId.trim() },
			select: {
				id: true,
				avatarUrl: true,
				campus: true,
				status: true,
			},
		});

		if (!targetUser || !targetUser.avatarUrl) {
			return res.status(404).json({ message: 'Avatar not found.' });
		}

		const isSelf = req.user.id === targetUser.id;
		const isSuperUser = req.user.role === 'SUPER_USER';
		const isSameCampusActive =
			Boolean(req.user.campus) &&
			targetUser.campus === req.user.campus &&
			targetUser.status === 'ACTIVE';

		if (!isSelf && !isSuperUser && !isSameCampusActive) {
			return res.status(403).json({
				message: 'You are not authorized to view this user avatar.',
			});
		}

		if (!isAllowedIntraAvatarUrl(targetUser.avatarUrl)) {
			return res.status(404).json({ message: 'Avatar URL is not a supported 42 Intra CDN asset.' });
		}

		const image = await fetchIntraAvatarImage(targetUser.avatarUrl);
		if (!image) {
			return res.status(404).json({ message: 'Unable to retrieve 42 Intra avatar.' });
		}

		res.setHeader('Content-Type', image.contentType);
		res.setHeader('Cache-Control', 'private, max-age=900');
		res.setHeader('X-Content-Type-Options', 'nosniff');
		// res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
		res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
		return res.status(200).send(image.buffer);
	} catch (error) {
		console.error('GET USER AVATAR ERROR:', error.message);
		return res.status(502).json({ message: 'Failed to load 42 Intra avatar.' });
	}
}
