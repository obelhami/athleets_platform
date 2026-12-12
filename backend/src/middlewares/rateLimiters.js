import rateLimit from 'express-rate-limit';

// Login brute-force protection: per IP (max 25 attempts per 15 minutes)
export const loginIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many login attempts. Please try again later.',
    },
});

// Login brute-force protection: per target email (max 10 attempts per 15 minutes)
export const loginAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email;
        return typeof email === 'string' && email.trim()
            ? `login:${email.trim().toLowerCase()}`
            : 'login:invalid';
    },
    validate: { keyGeneratorIpFallback: false },
    message: {
        message: 'Too many login attempts for this account. Please try again later.',
    },
});

// Signup spam protection: max 5 BDS registration requests per hour per IP
export const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many registration requests. Please try again later.',
    },
});

// Invitation token validation & activation throttling: max 15 per 15 minutes per IP
export const invitationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many invitation requests. Please try again later.',
    },
});

// Refresh endpoint throttling: max 60 refreshes per 15 minutes per IP
export const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many session refresh requests. Please try again later.',
    },
});

// OAuth initiation/callback throttling: max 30 per 15 minutes per IP
export const oauthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many OAuth requests. Please try again later.',
    },
});

// Limit 1: forgot-password per IP address (max 5 requests per 15 minutes)
export const forgotPasswordIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many requests. Please try again later.',
    },
});

// Limit 2: forgot-password per target email (max 2 emails per hour)
export const forgotPasswordEmailLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 2,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email;
        return typeof email === 'string' && email.trim()
            ? `email:${email.trim().toLowerCase()}`
            : 'email:invalid';
    },
    validate: { keyGeneratorIpFallback: false },
    message: {
        message: 'Too many requests. Please try again later.',
    },
});

// Reset endpoint: limit guessing of tokens (max 10 per 15 minutes per IP)
export const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many attempts. Please try again later.',
    },
});
