import { Schema, model, Document } from "mongoose";

export interface IOtpRequest extends Document {
    phoneNumber: string;
    otpHash: string;
    expiresAt: Date;
    attempts: number;
    verified: boolean;
    createdAt: Date;
}

const otpRequestSchema = new Schema<IOtpRequest>(
    {
        phoneNumber: {
            type: String,
            required: true,
            trim: true,
        },
        otpHash: {
            type: String,
            required: true,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
        attempts: {
            type: Number,
            default: 0,
        },
        verified: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

otpRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpRequestSchema.index({ phoneNumber: 1, createdAt: -1 });

export const OtpRequest = model<IOtpRequest>("OtpRequest", otpRequestSchema);