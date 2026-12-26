import { Server } from "socket.io";
import http from "http";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import protectRoute from "../middleware/protectRoute.js";
import { allowedOrigins } from "../config/security.js";
import { markDelivered } from "../utils/messageReceipts.js";
import { createAdapter } from "@socket.io/mongo-adapter";
import { waitUntil } from "@vercel/functions";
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
export async function initializeRealtime() {
  if (process.env.VERCEL || process.env.SHARED_STATE === "mongo") {
    const collection = mongoose.connection.db.collection("socket_io_events");
    await collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 });
    const events = {
      watch: (...args) => collection.watch(...args),
      find: (...args) => collection.find(...args),
      findOne: (...args) => collection.findOne(...args),
      insertOne: (...args) => {
        const pending = collection.insertOne(...args);
        // Finish publishing even when the HTTP response has already been sent.
        if (process.env.VERCEL) waitUntil(pending);
        return pending;
      },
    };
    io.adapter(createAdapter(events, { addCreatedAtField: true }));
    // Also remove stale presence after an instance ends without disconnect events.
    const timer = setInterval(() => { void publishPresence(); }, 15000);
    timer.unref();
    server.on("close", () => clearInterval(timer));
  }
}
async function publishPresence() {
  try {
    const sockets = await io.fetchSockets();
    io.emit("getOnlineUsers", [...new Set(sockets.map((socket) => socket.data.userId))]);
  } catch (error) {
    console.error("Presence update failed:", error.message);
  }
}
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
  socket.join(userId);
  void publishPresence();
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
    void publishPresence();
  });
});
export { app, io, server };
