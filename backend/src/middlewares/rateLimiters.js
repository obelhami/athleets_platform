import rateLimit from 'express-rate-limit';

// Limit 1: per IP address (max 10 requests per 15 minutes)
export const forgotPasswordIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many requests. Please try again later.',
    },
});

// Limit 2: per target email (max 3 emails per hour)
export const forgotPasswordEmailLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 2,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email;
        // Fall back to a shared key if the email is missing or invalid
        return typeof email === 'string'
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