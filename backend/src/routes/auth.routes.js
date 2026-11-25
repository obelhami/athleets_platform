import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { redirectTo42, handle42Callback } from '../controllers/auth42.controller.js';

const router = Router();

router.get('/42', redirectTo42);
router.get('/42/callback', handle42Callback);

router.get('/me', authenticate, (req, res) => {
	res.json({ user: req.user });
});

export default router;