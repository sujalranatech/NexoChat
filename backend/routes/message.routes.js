import express from "express";
import {
  getMessages,
  sendMessage,
  markRead,
} from "../controllers/message.controller.js";
import protectRoute from "../middleware/protectRoute.js";
import { sendLimiter, uploadLimiter } from "../config/security.js";
const router = express.Router();
router.use(protectRoute);
router.get("/:id", getMessages);
router.post("/send/:id", sendLimiter, uploadLimiter, sendMessage);
router.put("/:id/read", markRead);
export default router;
