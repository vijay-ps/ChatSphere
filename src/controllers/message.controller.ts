import { Response } from "express";
import { Message } from "../models/Message";
import { Group } from "../models/Group";
import { AuthRequest } from "../middleware/auth.middleware";

// Fetch paginated message history for a group
export async function getMessages(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params; // groupId
        const userId = req.user!.userId;
        const { page = "1", limit = "30" } = req.query;

        const group = await Group.findById(id);
        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.members.some((m) => m.toString() === userId)) {
            return res.status(403).json({ error: "You are not a member of this group." });
        }

        const pageNum = parseInt(page as string, 10);
        const limitNum = parseInt(limit as string, 10);
        const skip = (pageNum - 1) * limitNum;

        const messages = await Message.find({ groupId: id })
            .sort({ createdAt: -1 }) // newest first
            .skip(skip)
            .limit(limitNum)
            .populate("senderId", "name phoneNumber");

        return res.status(200).json({
            messages: messages.reverse(), // reverse so client gets oldest-to-newest for display
            page: pageNum,
            limit: limitNum,
        });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Mark all unread messages in a group as read by the current user
export async function markMessagesRead(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params; // groupId
        const userId = req.user!.userId;

        const group = await Group.findById(id);
        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.members.some((m) => m.toString() === userId)) {
            return res.status(403).json({ error: "You are not a member of this group." });
        }

        const result = await Message.updateMany(
            { groupId: id, readBy: { $ne: userId } },
            { $addToSet: { readBy: userId } }
        );

        return res.status(200).json({
            message: "Messages marked as read.",
            modifiedCount: result.modifiedCount,
        });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}