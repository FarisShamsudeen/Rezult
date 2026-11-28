export const ENDPOINTS = {
    API_BASE: '/api',
    HEALTH: '/health',
    AUTH: {
        BASE: '/auth',
        SIGNUP: '/signup',
        VERIFY_OTP: '/verify-otp',
        RESEND_OTP: '/resend-otp',
        LOGIN: '/login',
        GOOGLE: '/google',
        FORGOT_PASSWORD: '/forgot-password',
        RESET_PASSWORD: '/reset-password',
        REFRESH_TOKEN: '/refresh-token',
        LOGOUT: '/logout',
        ME: '/me',
        PROFILE: '/profile',
        CHANGE_PASSWORD: '/change-password',
    },
    SUPPORT: {
        BASE: '/support',
    },
    NOTIFICATIONS: {
        BASE: '/notifications',
    },
    CHAT: {
        BASE: '/chat',
    },
    SUBSCRIPTIONS: {
        BASE: '/subscriptions',
    },
    CANDIDATES: {
        BASE: '/candidates',
        ROOT: '/',
        STATS: '/stats',
        TOGGLE_STATUS: '/:id/toggle-status',
    },
    REZULTERS: {
        BASE: '/rezulters',
        ROOT: '/',
        STATS: '/stats',
        TOGGLE_STATUS: '/:id/toggle-status',
    },
    TEST: {
        BASE: '/test',
        PROTECTED: '/protected',
        REZULTER_ONLY: '/rezulter-only',
    },
    SUPER_ADMIN: {
        BASE: '/super-admin',
        DASHBOARD: '/dashboard',
        ASSESSMENTS: '/assessments',
    },
    ASSESSMENTS: {
        BASE: '/assessments',
        ROOT: '/',
    }
} as const;
