import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { getMessages, markMessagesRead } from "../controllers/message.controller";

const router = Router();

router.use(authenticate);

router.get("/:id/messages", getMessages);       // GET /groups/:id/messages
router.patch("/:id/messages/read", markMessagesRead); // PATCH /groups/:id/messages/read

export default router;