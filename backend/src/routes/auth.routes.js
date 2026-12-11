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
    invitationLimiter,
    loginAccountLimiter,
    loginIpLimiter,
    oauthLimiter,
    refreshLimiter,
    resetPasswordLimiter,
    signupLimiter,
} from '../middlewares/rateLimiters.js';
import { setNoCacheHeaders } from '../utils/authCookies.js';

const router = Router();

export function getAllowedOrigin() {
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

/**
 * Strict CSRF Origin/Referer verification for cookie-authenticated state-changing requests.
 * Rejects mismatched origins AND rejects requests lacking both Origin and Referer.
 */
export function verifySameOrigin(req, res, next) {
    const allowedOrigin = getAllowedOrigin();
    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    if (originHeader) {
        if (originHeader !== allowedOrigin) {
            return res.status(403).json({
                message: 'Cross-origin request denied.',
            });
        }
        return next();
    }

    if (refererHeader) {
        try {
            const refererOrigin = new URL(refererHeader).origin;
            if (refererOrigin !== allowedOrigin) {
                return res.status(403).json({
                    message: 'Cross-origin request denied.',
                });
            }
            return next();
        } catch {
            return res.status(403).json({
                message: 'Invalid request referer.',
            });
        }
    }

    return res.status(403).json({
        message: 'Cross-origin request denied.',
    });
}

router.get('/42', oauthLimiter, redirectTo42);
router.get('/42/callback', oauthLimiter, handle42Callback);
router.post('/signup', signupLimiter, signupFunction);
router.post('/login', loginIpLimiter, loginAccountLimiter, login);
router.post('/refresh', refreshLimiter, verifySameOrigin, refreshSession);
router.post('/logout', verifySameOrigin, logout);

router.get('/validate-invitation', invitationLimiter, validateInvitationToken);
router.post('/set-password', invitationLimiter, setPassword);
router.post('/reset-password', resetPasswordLimiter, resetPassword);
router.post('/forgot-password', forgotPasswordIpLimiter, forgotPasswordEmailLimiter, forgotPassword);

router.get('/me', authenticate, (req, res) => {
    return res.json({ user: req.user });
});

export default router;
