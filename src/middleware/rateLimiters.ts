import rateLimit from "express-rate-limit";

// Strict limit on OTP requests — this is your most abuse-prone endpoint (SMS costs money)
export const otpRequestLimiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 3,
    message: { error: "Too many OTP requests. Please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
});

// Slightly looser limit on OTP verification (allow for typos/retries)
export const otpVerifyLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 10,
    message: { error: "Too many verification attempts. Please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
});

// General API rate limit — applied globally as a baseline
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 300,
    message: { error: "Too many requests. Please slow down." },
    standardHeaders: true,
    legacyHeaders: false,
});