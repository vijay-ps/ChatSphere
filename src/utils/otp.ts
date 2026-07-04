import bcrypt from "bcrypt";

const OTP_LENGTH = 6;
const SALT_ROUNDS = 10;

export function generateOtp(): string {
    const min = 10 ** (OTP_LENGTH - 1);
    const max = 10 ** OTP_LENGTH - 1;
    return Math.floor(min + Math.random() * (max - min)).toString();
}

export async function hashOtp(otp: string): Promise<string> {
    return bcrypt.hash(otp, SALT_ROUNDS);
}

export async function compareOtp(otp: string, hash: string): Promise<boolean> {
    return bcrypt.compare(otp, hash);
}