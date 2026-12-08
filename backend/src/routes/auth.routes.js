import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { redirectTo42, handle42Callback } from '../controllers/auth42.controller.js';
import {
    signupFunction,
    validateInvitationToken,
    setPassword,
    login,
    refreshSession,
    logout,
    resetPassword,
    forgotPassword,
} from '../controllers/auth.controller.js';
import {
    forgotPasswordIpLimiter,
    forgotPasswordEmailLimiter,
    resetPasswordLimiter,
} from '../middlewares/rateLimiters.js';
import { setNoCacheHeaders } from '../utils/authCookies.js';

const router = Router();

function getAllowedOrigin() {
    const raw = process.env.FRONTEND_URL || 'http://localhost:5173';
    try {
        return new URL(raw).origin;
    } catch {
        return raw.replace(/\/+$/, '');
    }
}

// Prevent caching on all authentication endpoints (avoids stale 304 responses for /me or /refresh)
router.use((req, res, next) => {
    setNoCacheHeaders(res);
    return next();
});

// CSRF Origin check for cookie-authenticated state-changing auth requests
function verifySameOrigin(req, res, next) {
    const allowedOrigin = getAllowedOrigin();
    const originHeader = req.headers.origin;

    if (originHeader && originHeader !== allowedOrigin) {
        return res.status(403).json({
            message: 'Cross-origin request denied.',
        });
    }

    if (!originHeader && req.headers.referer) {
        try {
            const refererOrigin = new URL(req.headers.referer).origin;
            if (refererOrigin !== allowedOrigin) {
                return res.status(403).json({
                    message: 'Cross-origin request denied.',
                });
            }
        } catch {
            return res.status(403).json({
                message: 'Invalid request referer.',
            });
        }
    }

    return next();
}

router.get('/42', redirectTo42);
router.get('/42/callback', handle42Callback);
router.post('/signup', signupFunction);
router.post('/login', login);
router.post('/refresh', verifySameOrigin, refreshSession);
router.post('/logout', verifySameOrigin, logout);

router.get('/validate-invitation', validateInvitationToken);
router.post('/set-password', setPassword);
router.post('/reset-password', resetPasswordLimiter, resetPassword);
router.post('/forgot-password', forgotPasswordIpLimiter, forgotPasswordEmailLimiter, forgotPassword);

router.get('/me', authenticate, (req, res) => {
    return res.json({ user: req.user });
});

export default router;
