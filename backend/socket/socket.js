import { Server } from "socket.io";
import http from "http";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import protectRoute from "../middleware/protectRoute.js";
import { allowedOrigins } from "../config/security.js";
import { markDelivered } from "../utils/messageReceipts.js";
const app = express(),
  server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins(),
    methods: ["GET", "POST"],
    credentials: true,
  },
  allowRequest: (req, done) =>
    done(
      null,
      !req.headers.origin || allowedOrigins().includes(req.headers.origin),
    ),
});
const userSockets = new Map();
export const getReceiverSocketId = (receiverId) =>
  userSockets.get(String(receiverId));
io.use((socket, next) => {
  const req = socket.request;
  if (socket.handshake.auth.token)
    req.headers.authorization = "Bearer " + socket.handshake.auth.token;
  cookieParser()(req, {}, (error) => {
    if (error) return next(error);
    protectRoute(
      req,
      {
        status() {
          return this;
        },
        json() {
          next(new Error("Unauthorized"));
        },
      },
      () => {
        socket.data.userId = String(req.user._id);
        next();
      },
    );
  });
});
io.on("connection", (socket) => {
  const userId = socket.data.userId;
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(socket.id);
  socket.join(userId);
  io.emit("getOnlineUsers", Array.from(userSockets.keys()));
  void markDelivered(userId, io).catch((error) =>
    console.error("Delivery update failed:", error.message),
  );
  let lastTyping = 0;
  const typingTargets = new Set();
  socket.on("typing", ({ receiverId } = {}) => {
    if (
      !mongoose.isValidObjectId(receiverId) ||
      receiverId === userId ||
      Date.now() - lastTyping < 700
    )
      return;
    lastTyping = Date.now();
    typingTargets.add(receiverId);
    io.to(receiverId).emit("displayTyping", { typingId: userId });
  });
  socket.on("stopTyping", ({ receiverId } = {}) => {
    if (!mongoose.isValidObjectId(receiverId)) return;
    typingTargets.delete(receiverId);
    io.to(receiverId).emit("hideTyping", { typingId: userId });
  });
  socket.on("messageReceived", () => {
    void markDelivered(userId, io).catch(() => {});
  });
  socket.on("disconnect", () => {
    typingTargets.forEach((receiverId) =>
      io.to(receiverId).emit("hideTyping", { typingId: userId }),
    );
    const sockets = userSockets.get(userId);
    sockets?.delete(socket.id);
    if (!sockets?.size) userSockets.delete(userId);
    io.emit("getOnlineUsers", Array.from(userSockets.keys()));
  });
});
export { app, io, server };
