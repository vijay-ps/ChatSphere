import { OtpRequest } from "../models/OtpRequest";
import { generateOtp, hashOtp, compareOtp } from "../utils/otp";

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;
const MAX_REQUESTS_PER_WINDOW = 3;
const WINDOW_MINUTES = 10;

export async function requestOtp(phoneNumber: string): Promise<string> {
    // Rate limit: check how many OTP requests this number made recently
    const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000);
    const recentCount = await OtpRequest.countDocuments({
        phoneNumber,
        createdAt: { $gte: windowStart },
    });

    if (recentCount >= MAX_REQUESTS_PER_WINDOW) {
        throw new Error("Too many OTP requests. Please try again later.");
    }

    const otp = generateOtp();
    const otpHash = await hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await OtpRequest.create({ phoneNumber, otpHash, expiresAt });

    // In production: send via SMS provider (Twilio/MSG91)
    // In dev: return the OTP so you can test without burning SMS credits
    return otp;
}

export async function verifyOtpCode(phoneNumber: string, otp: string): Promise<boolean> {
    const otpDoc = await OtpRequest.findOne({ phoneNumber, verified: false })
        .sort({ createdAt: -1 });

    if (!otpDoc) {
        throw new Error("No pending OTP request found. Please request a new OTP.");
    }

    if (otpDoc.expiresAt < new Date()) {
        throw new Error("OTP has expired. Please request a new one.");
    }

    if (otpDoc.attempts >= MAX_ATTEMPTS) {
        throw new Error("Maximum verification attempts exceeded. Please request a new OTP.");
    }

    const isMatch = await compareOtp(otp, otpDoc.otpHash);

    if (!isMatch) {
        otpDoc.attempts += 1;
        await otpDoc.save();
        throw new Error("Invalid OTP.");
    }

    otpDoc.verified = true;
    await otpDoc.save();
    return true;
}