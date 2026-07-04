
import { Router } from "express";
import { sendOtp, verifyOtp, refreshToken, logout } from "../controllers/auth.controller";
import { otpRequestLimiter, otpVerifyLimiter } from "../middleware/rateLimiters";

const router = Router();

router.post("/send-otp", otpRequestLimiter, sendOtp);
router.post("/verify-otp", otpVerifyLimiter, verifyOtp);
router.post("/refresh", refreshToken);
router.post("/logout", logout);

export default router;