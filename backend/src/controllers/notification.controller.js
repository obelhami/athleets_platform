import { prisma } from '../lib/prisma.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/notifications
 * Returns persisted notifications strictly for the authenticated user.
 */
export async function getMyNotifications(req, res) {
	try {
		const [notifications, unreadCount] = await Promise.all([
			prisma.notification.findMany({
				where: { userId: req.user.id },
				orderBy: { createdAt: 'desc' },
				take: 30,
				include: {
					tournament: {
						select: {
							id: true,
							name: true,
							campus: true,
							status: true,
						},
					},
					marketSession: {
						select: {
							id: true,
							status: true,
							activatedAt: true,
							closesAt: true,
						},
					},
				},
			}),
			prisma.notification.count({
				where: {
					userId: req.user.id,
					readAt: null,
				},
			}),
		]);

		return res.status(200).json({
			notifications,
			unreadCount,
		});
	} catch (error) {
		console.error('GET NOTIFICATIONS ERROR:', error?.message || error);
		return res.status(500).json({ message: 'Failed to load notifications.' });
	}
}

/**
 * PATCH /api/notifications/:notificationId/read
 * Marks a single persisted notification belonging to the authenticated user as read.
 */
export async function markNotificationRead(req, res) {
	try {
		const rawId = req.params?.notificationId;
		if (typeof rawId !== 'string' || !UUID_REGEX.test(rawId.trim())) {
			return res.status(400).json({ message: 'Invalid notification ID.' });
		}

		const id = rawId.trim();
		const existing = await prisma.notification.findFirst({
			where: { id, userId: req.user.id },
			select: { id: true, readAt: true },
		});

		if (!existing) {
			return res.status(404).json({ message: 'Notification not found.' });
		}

		const updated = existing.readAt
			? existing
			: await prisma.notification.update({
					where: { id: existing.id },
					data: { readAt: new Date() },
					select: { id: true, readAt: true },
				});

		const unreadCount = await prisma.notification.count({
			where: { userId: req.user.id, readAt: null },
		});

		return res.status(200).json({
			message: 'Notification marked as read.',
			notification: updated,
			unreadCount,
		});
	} catch (error) {
		console.error('MARK NOTIFICATION READ ERROR:', error?.message || error);
		return res.status(500).json({ message: 'Failed to update notification.' });
	}
}

/**
 * PATCH /api/notifications/read-all
 * Marks all unread persisted notifications for the authenticated user as read.
 */
export async function markAllNotificationsRead(req, res) {
	try {
		await prisma.notification.updateMany({
			where: {
				userId: req.user.id,
				readAt: null,
			},
			data: {
				readAt: new Date(),
			},
		});

		return res.status(200).json({
			message: 'All notifications marked as read.',
			unreadCount: 0,
		});
	} catch (error) {
		console.error('MARK ALL NOTIFICATIONS READ ERROR:', error?.message || error);
		return res.status(500).json({ message: 'Failed to update notifications.' });
	}
}
