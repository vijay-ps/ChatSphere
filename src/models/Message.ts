import { Schema, model, Document, Types } from "mongoose";

export interface IMessage extends Document {
    groupId: Types.ObjectId;
    senderId: Types.ObjectId;
    content: string;
    readBy: Types.ObjectId[];
    createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
    {
        groupId: {
            type: Schema.Types.ObjectId,
            ref: "Group",
            required: true,
        },
        senderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000,
        },
        readBy: {
            type: [{ type: Schema.Types.ObjectId, ref: "User" }],
            default: [],
        },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// Speeds up paginated message history fetch per group
messageSchema.index({ groupId: 1, createdAt: -1 });

export const Message = model<IMessage>("Message", messageSchema);