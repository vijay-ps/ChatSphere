import { Request, Response } from "express";
import { User } from "../models/User";
import { requestOtp, verifyOtpCode } from "../services/otp.service";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";

export async function sendOtp(req: Request, res: Response) {
    try {
        const { phoneNumber } = req.body;

        if (!phoneNumber || typeof phoneNumber !== "string") {
            return res.status(400).json({ error: "phoneNumber is required." });
        }

        const otp = await requestOtp(phoneNumber);

        // Remove devOtp in production once SMS provider is wired in
        return res.status(200).json({
            message: "OTP sent successfully.",
            devOtp: process.env.NODE_ENV === "development" ? otp : undefined,
        });
    } catch (err: any) {
        return res.status(400).json({ error: err.message });
    }
}

export async function verifyOtp(req: Request, res: Response) {
    try {
        const { phoneNumber, otp, name } = req.body;

        if (!phoneNumber || !otp) {
            return res.status(400).json({ error: "phoneNumber and otp are required." });
        }

        await verifyOtpCode(phoneNumber, otp);

        // Find existing user or create new one (signup + login combined)
        let user = await User.findOne({ phoneNumber });
        let isNewUser = false;

        if (!user) {
            user = await User.create({ phoneNumber, name: name || "" });
            isNewUser = true;
        }

        const payload = { userId: user._id.toString(), phoneNumber: user.phoneNumber };
        const accessToken = signAccessToken(payload);
        const refreshToken = signRefreshToken(payload);

        return res.status(200).json({
            accessToken,
            refreshToken,
            isNewUser,
            user: {
                id: user._id,
                phoneNumber: user.phoneNumber,
                name: user.name,
            },
        });
    } catch (err: any) {
        return res.status(400).json({ error: err.message });
    }
}

export async function refreshToken(req: Request, res: Response) {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({ error: "refreshToken is required." });
        }

        const decoded = verifyRefreshToken(refreshToken);
        const newAccessToken = signAccessToken({
            userId: decoded.userId,
            phoneNumber: decoded.phoneNumber,
        });

        return res.status(200).json({ accessToken: newAccessToken });
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired refresh token." });
    }
}

export async function logout(req: Request, res: Response) {
    // Stateless JWT — logout is handled client-side by discarding tokens.
    // If you later add a token blacklist (Redis), invalidate here.
    return res.status(200).json({ message: "Logged out successfully." });
}