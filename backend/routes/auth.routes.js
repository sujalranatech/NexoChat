import express from "express";
import { login, logout, signup } from "../controllers/auth.controller.js";
import { authLimiter, signupLimiter } from "../config/security.js";

const router = express.Router();

router.post("/signup", signupLimiter, signup);
router.post("/login", authLimiter, login);
router.post("/logout", logout);

export default router;
