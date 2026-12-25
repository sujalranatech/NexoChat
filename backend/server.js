import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import messageRoutes from "./routes/message.routes.js";
import userRoutes from "./routes/user.routes.js";
import connectToMongoDB from "./db/connectToMongoDB.js";
import { app, server } from "./socket/socket.js";
import Message from "./models/message.model.js";
import Conversation from "./models/conversation.model.js";
import {
  securityHeaders,
  originGuard,
  createLimiter,
  validateProductionConfig,
} from "./config/security.js";
validateProductionConfig();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS)
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.use(securityHeaders());
app.use(
  "/api",
  createLimiter(Number(process.env.API_RATE_LIMIT || 300)),
  originGuard,
);
app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/users", userRoutes);
app.get("/health", (_req, res) =>
  res.json({ status: "ok", service: "NexoChat" }),
);
app.get("/", (_req, res, next) =>
  process.env.NODE_ENV === "production"
    ? next()
    : res.json({ status: "ok", service: "NexoChat" }),
);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API endpoint not found." }),
);
if (process.env.NODE_ENV === "production") {
  const root = fileURLToPath(new URL("../frontend/dist", import.meta.url));
  app.use(express.static(root));
  app.get("*", (_req, res) => res.sendFile(path.join(root, "index.html")));
}
app.use((error, _req, res, _next) =>
  res
    .status(error.status || 500)
    .json({
      error:
        error.type === "entity.too.large"
          ? "Choose an image smaller than 5 MB."
          : "The request could not be processed.",
    }),
);
try {
  await connectToMongoDB();
  await Promise.all([Message.init(), Conversation.init()]);
  server.listen(process.env.PORT || 5000, () =>
    console.log(
      "NexoChat backend running on port " + (process.env.PORT || 5000),
    ),
  );
} catch (error) {
  console.error("Backend startup failed:", error.message);
  process.exitCode = 1;
}
const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on("SIGTERM", shutdown);
