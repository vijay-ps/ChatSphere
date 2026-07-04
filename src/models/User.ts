import { Schema, model, Document } from "mongoose";

export interface IUser extends Document {
    phoneNumber: string;
    name: string;
    onlineStatus: boolean;
    createdAt: Date;
}

const userSchema = new Schema<IUser>(
    {
        phoneNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            match: /^\+?[1-9]\d{9,14}$/,
        },
        name: {
            type: String,
            trim: true,
            default: "",
        },
        onlineStatus: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

userSchema.index({ phoneNumber: 1 }, { unique: true });

export const User = model<IUser>("User", userSchema);