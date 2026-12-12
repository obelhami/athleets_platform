import express from 'express';
import { getUserAvatar } from '../controllers/user.avatar.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/:userId/avatar', authenticate, getUserAvatar);

export default router;
