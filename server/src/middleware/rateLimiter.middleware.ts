import rateLimit from 'express-rate-limit';

const skipInDev = () => process.env.NODE_ENV !== 'production';

// Global Rate Limiter: Applies to all endpoints to prevent general abuse
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 1000,
    skip: skipInDev,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many requests from this IP, please try again after 15 minutes'
    }
});

// Auth Rate Limiter: Stricter limit for authentication routes to prevent brute-force
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10,
    skip: skipInDev,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many authentication attempts from this IP, please try again after 15 minutes'
    }
});

// Resend OTP Rate Limiter: Specific limit for OTP requests
export const otpLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    limit: 3,
    skip: skipInDev,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many OTP requests from this IP, please try again after 5 minutes'
    }
});
