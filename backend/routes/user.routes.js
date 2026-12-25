import express from "express";
import {
  getUsersForSidebar,
  updateUserProfile,
} from "../controllers/user.controller.js";
import protectRoute from "../middleware/protectRoute.js";
import { uploadLimiter } from "../config/security.js";
const router = express.Router();
router.use(protectRoute);
router.get("/", getUsersForSidebar);
router.get("/me", (req, res) => res.json(req.user));
router.put("/update", uploadLimiter, updateUserProfile);
export default router;
