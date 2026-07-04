import { Schema, model, Document, Types } from "mongoose";

export interface IGroup extends Document {
    name: string;
    description: string;
    members: Types.ObjectId[];
    admins: Types.ObjectId[];
    createdBy: Types.ObjectId;
    lastMessage: string;
    lastMessageAt: Date | null;
    createdAt: Date;
}

const groupSchema = new Schema<IGroup>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },
        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 300,
        },
        members: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            default: [],
        },
        admins: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            default: [],
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        lastMessage: {
            type: String,
            default: "",
        },
        lastMessageAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

// Speeds up "list groups I belong to" and "sort by recent activity"
groupSchema.index({ members: 1 });
groupSchema.index({ lastMessageAt: -1 });

export const Group = model<IGroup>("Group", groupSchema);