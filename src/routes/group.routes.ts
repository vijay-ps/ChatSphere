import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
    createGroup,
    listMyGroups,
    getGroupById,
    updateGroup,
    addMember,
    removeMember,
    deleteGroup,
} from "../controllers/group.controller";

const router = Router();

router.use(authenticate); // every group route requires a logged-in user

router.post("/", createGroup);
router.get("/", listMyGroups);
router.get("/:id", getGroupById);
router.patch("/:id", updateGroup);
router.post("/:id/members", addMember);
router.delete("/:id/members/:userId", removeMember);
router.delete("/:id", deleteGroup);

export default router;