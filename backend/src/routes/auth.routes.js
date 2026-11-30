import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { redirectTo42, handle42Callback } from '../controllers/auth42.controller.js';
import { signupFunction, setPassword, login } from '../controllers/auth.controller.js';

const router = Router();

router.get('/42', redirectTo42);
router.get('/42/callback', handle42Callback);
router.post('/signup', signupFunction);
router.post('/login', login);

router.post('/set-password', setPassword);


router.get('/me', authenticate, (req, res) => {
	res.json({ user: req.user });
});

export default router;