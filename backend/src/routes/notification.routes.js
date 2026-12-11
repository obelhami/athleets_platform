import express from 'express';
import {
	getMyNotifications,
	markAllNotificationsRead,
	markNotificationRead,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getMyNotifications);
router.patch('/read-all', authenticate, markAllNotificationsRead);
router.patch('/:notificationId/read', authenticate, markNotificationRead);

export default router;
