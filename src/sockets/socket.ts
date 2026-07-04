import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import mongoose from "mongoose";
import { verifyAccessToken } from "../utils/jwt";
import { Group } from "../models/Group";
import { Message } from "../models/Message";
import { User } from "../models/User";

interface AuthedSocket extends Socket {
    userId?: string;
}

// ---- Rate limiting state ----
const messageTimestamps = new Map<string, number[]>();
const MESSAGE_LIMIT = 10;         // max messages
const MESSAGE_WINDOW_MS = 10_000; // per 10 seconds

function isRateLimited(userId: string): boolean {
    const now = Date.now();
    const timestamps = messageTimestamps.get(userId) || [];
    const recent = timestamps.filter((t) => now - t < MESSAGE_WINDOW_MS);

    if (recent.length >= MESSAGE_LIMIT) {
        messageTimestamps.set(userId, recent);
        return true;
    }

    recent.push(now);
    messageTimestamps.set(userId, recent);
    return false;
}

// ---- Multi-device presence tracking ----
// Tracks how many active sockets each user has open. Only flip to
// offline when the LAST connection for that user disconnects.
const activeConnections = new Map<string, number>();

async function handleUserConnect(userId: string) {
    const count = (activeConnections.get(userId) || 0) + 1;
    activeConnections.set(userId, count);

    if (count === 1) {
        await User.findByIdAndUpdate(userId, { onlineStatus: true });
    }
}

async function handleUserDisconnect(userId: string) {
    const count = (activeConnections.get(userId) || 1) - 1;

    if (count <= 0) {
        activeConnections.delete(userId);
        messageTimestamps.delete(userId); // prevent unbounded memory growth
        await User.findByIdAndUpdate(userId, { onlineStatus: false });
    } else {
        activeConnections.set(userId, count);
    }
}

// ---- Helper: validate groupId + confirm membership in one place ----
async function assertGroupMembership(groupId: string, userId: string) {
    if (!mongoose.isValidObjectId(groupId)) {
        throw new Error("Invalid group ID.");
    }

    const group = await Group.findById(groupId);

    if (!group) {
        throw new Error("Group not found.");
    }

    if (!group.members.some((m) => m.toString() === userId)) {
        throw new Error("Not authorized for this group.");
    }

    return group;
}

export function initSocket(httpServer: HttpServer) {
    // src/sockets/socket.ts
    const io = new Server(httpServer, {
        cors: { origin: process.env.CLIENT_ORIGIN || "*" },
    });

    // Auth middleware for socket handshake
    io.use((socket: AuthedSocket, next) => {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication token missing."));
        }

        try {
            const decoded = verifyAccessToken(token);
            socket.userId = decoded.userId;
            next();
        } catch {
            next(new Error("Invalid or expired token."));
        }
    });

    io.on("connection", async (socket: AuthedSocket) => {
        const userId = socket.userId!;

        try {
            await handleUserConnect(userId);
        } catch (err) {
            console.error("Failed to mark user online:", err);
        }

        // JOIN GROUP ROOM
        socket.on("join_group", async (groupId: string) => {
            try {
                await assertGroupMembership(groupId, userId);
                socket.join(groupId);
                socket.emit("joined_group", { groupId });
            } catch (err: any) {
                socket.emit("error", { message: err.message });
            }
        });

        // LEAVE GROUP ROOM (e.g. when user navigates away from a chat screen)
        socket.on("leave_group", (groupId: string) => {
            socket.leave(groupId);
        });

        // SEND MESSAGE — rate-limited, validated, saved to DB, then broadcast
        socket.on(
            "send_message",
            async ({ groupId, content }: { groupId: string; content: string }) => {
                try {
                    if (isRateLimited(userId)) {
                        socket.emit("error", {
                            message: "You're sending messages too quickly. Please slow down.",
                        });
                        return;
                    }

                    const trimmedContent = (content || "").trim();

                    if (trimmedContent.length === 0) {
                        socket.emit("error", { message: "Message content cannot be empty." });
                        return;
                    }

                    if (trimmedContent.length > 2000) {
                        socket.emit("error", { message: "Message exceeds maximum length." });
                        return;
                    }

                    const group = await assertGroupMembership(groupId, userId);

                    const message = await Message.create({
                        groupId,
                        senderId: userId,
                        content: trimmedContent,
                        readBy: [userId], // sender has implicitly "read" their own message
                    });

                    group.lastMessage = trimmedContent;
                    group.lastMessageAt = new Date();
                    await group.save();

                    const populatedMessage = await message.populate("senderId", "name phoneNumber");

                    // Broadcast to everyone in the room, including sender (so their own UI updates consistently)
                    io.to(groupId).emit("receive_message", populatedMessage);
                } catch (err: any) {
                    socket.emit("error", { message: err.message });
                }
            }
        );

        // TYPING INDICATORS
        socket.on("typing_start", async ({ groupId }: { groupId: string }) => {
            try {
                await assertGroupMembership(groupId, userId);
                socket.to(groupId).emit("typing_start", { groupId, userId });
            } catch {
                // Silently ignore — typing indicators aren't critical enough to surface errors for
            }
        });

        socket.on("typing_stop", async ({ groupId }: { groupId: string }) => {
            try {
                await assertGroupMembership(groupId, userId);
                socket.to(groupId).emit("typing_stop", { groupId, userId });
            } catch {
                // Silently ignore
            }
        });

        // READ RECEIPT (real-time notify, in addition to the REST endpoint)
        socket.on("message_read", async ({ groupId }: { groupId: string }) => {
            try {
                await assertGroupMembership(groupId, userId);

                await Message.updateMany(
                    { groupId, readBy: { $ne: userId } },
                    { $addToSet: { readBy: userId } }
                );

                socket.to(groupId).emit("message_read", { groupId, userId });
            } catch (err: any) {
                socket.emit("error", { message: err.message });
            }
        });

        // DISCONNECT — mark user offline only if this was their last active connection
        socket.on("disconnect", async () => {
            try {
                await handleUserDisconnect(userId);
            } catch (err) {
                console.error("Failed to mark user offline:", err);
            }
        });
    });

    return io;
}