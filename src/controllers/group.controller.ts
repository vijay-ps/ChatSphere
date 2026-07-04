import { Response } from "express";
import { Types } from "mongoose";
import { Group } from "../models/Group";
import { User } from "../models/User";
import { AuthRequest } from "../middleware/auth.middleware";

// Create a new group — creator becomes first member and admin
export async function createGroup(req: AuthRequest, res: Response) {
    try {
        const { name, description, memberIds } = req.body;
        const userId = req.user!.userId;

        if (!name || typeof name !== "string") {
            return res.status(400).json({ error: "Group name is required." });
        }

        // Validate memberIds are real users, if provided
        let validMemberIds: string[] = [];
        if (Array.isArray(memberIds) && memberIds.length > 0) {
            const existingUsers = await User.find({ _id: { $in: memberIds } }).select("_id");
            validMemberIds = existingUsers.map((u) => u._id.toString());
        }

        // Ensure creator is always included, no duplicates
        const members = Array.from(new Set([userId, ...validMemberIds]));

        const group = await Group.create({
            name,
            description: description || "",
            members,
            admins: [userId],
            createdBy: userId,
        });

        return res.status(201).json({ group });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// List all groups the logged-in user belongs to, sorted by recent activity
export async function listMyGroups(req: AuthRequest, res: Response) {
    try {
        const userId = req.user!.userId;

        const groups = await Group.find({ members: userId })
            .sort({ lastMessageAt: -1, createdAt: -1 })
            .select("name description members admins lastMessage lastMessageAt createdAt");

        return res.status(200).json({ groups });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Get a single group's details (must be a member)
export async function getGroupById(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params;
        const userId = req.user!.userId;

        const group = await Group.findById(id);

        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.members.some((m) => m.toString() === userId)) {
            return res.status(403).json({ error: "You are not a member of this group." });
        }

        return res.status(200).json({ group });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Update group name/description — admin only
export async function updateGroup(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params;
        const { name, description } = req.body;
        const userId = req.user!.userId;

        const group = await Group.findById(id);

        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.admins.some((a) => a.toString() === userId)) {
            return res.status(403).json({ error: "Only admins can update group details." });
        }

        if (name) group.name = name;
        if (description !== undefined) group.description = description;

        await group.save();

        return res.status(200).json({ group });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Add a member to the group — admin only
export async function addMember(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params;
        const { userId: newMemberId } = req.body;
        const requesterId = req.user!.userId;

        if (!newMemberId) {
            return res.status(400).json({ error: "userId is required." });
        }

        const group = await Group.findById(id);

        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.admins.some((a) => a.toString() === requesterId)) {
            return res.status(403).json({ error: "Only admins can add members." });
        }

        const newUser = await User.findById(newMemberId);
        if (!newUser) {
            return res.status(404).json({ error: "User to add does not exist." });
        }

        if (group.members.some((m) => m.toString() === newMemberId)) {
            return res.status(400).json({ error: "User is already a member." });
        }

        group.members.push(new Types.ObjectId(newMemberId));
        await group.save();

        return res.status(200).json({ group });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Remove a member — admin can remove anyone, a user can remove themself (leave group)
export async function removeMember(req: AuthRequest, res: Response) {
    try {
        const { id, userId: targetUserId } = req.params;
        const requesterId = req.user!.userId;

        const group = await Group.findById(id);

        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        const isAdmin = group.admins.some((a) => a.toString() === requesterId);
        const isSelfLeaving = requesterId === targetUserId;

        if (!isAdmin && !isSelfLeaving) {
            return res.status(403).json({ error: "Only admins can remove other members." });
        }

        // Prevent removing the last admin without reassigning
        if (
            group.admins.some((a) => a.toString() === targetUserId) &&
            group.admins.length === 1
        ) {
            return res.status(400).json({
                error: "Cannot remove the last admin. Assign a new admin first.",
            });
        }

        group.members = group.members.filter((m) => m.toString() !== targetUserId);
        group.admins = group.admins.filter((a) => a.toString() !== targetUserId);

        await group.save();

        return res.status(200).json({ group });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}

// Delete a group — creator or admin only
export async function deleteGroup(req: AuthRequest, res: Response) {
    try {
        const { id } = req.params;
        const userId = req.user!.userId;

        const group = await Group.findById(id);

        if (!group) {
            return res.status(404).json({ error: "Group not found." });
        }

        if (!group.admins.some((a) => a.toString() === userId)) {
            return res.status(403).json({ error: "Only admins can delete this group." });
        }

        await group.deleteOne();

        // Note: associated messages are left as-is here for simplicity.
        // In production, you'd likely cascade-delete or archive them.
        return res.status(200).json({ message: "Group deleted successfully." });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
}