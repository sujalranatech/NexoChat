import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { MongoRateLimitStore, prepareRateLimitStore } from "../config/mongoRateLimitStore.js";
const require = createRequire(new URL("../../frontend/package.json", import.meta.url));
const { io } = require("socket.io-client");
const children = [], sockets = [];
const event = (socket, name) => once(socket, name, { signal: AbortSignal.timeout(30000) });
const waitFor = async (check) => {
  const until = Date.now() + 30000;
  while (Date.now() < until) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for shared state");
};
try {
  assert.equal(process.env.NODE_ENV, "test", "Run through scripts/verify.mjs on its isolated database");
  await mongoose.connect(process.env.MONGO_DB_URI);
  await prepareRateLimitStore();
  const prefix = "qa-" + randomUUID();
  const a = new MongoRateLimitStore(prefix), b = new MongoRateLimitStore(prefix);
  a.init({ windowMs: 60000 }); b.init({ windowMs: 60000 });
  const counts = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).increment("same-client")));
  assert.equal(Math.max(...counts.map((item) => item.totalHits)), 40);
  await a.decrement("same-client");
  assert.equal((await b.increment("same-client")).totalHits, 40);
  await mongoose.connection.db.collection("http_rate_limits").updateOne(
    { _id: prefix + ":same-client" }, { $set: { expiresAt: new Date(0) } },
  );
  assert.equal((await b.increment("same-client")).totalHits, 1);
  await a.resetKey("same-client");
  assert.equal((await b.increment("same-client")).totalHits, 1);
  console.log("PASS atomic rate limits shared across instances, decrement, expiry and reset");
  for (const port of [5301, 5302]) {
    const child = spawn(process.execPath, ["server.js"], {
      cwd: new URL("../", import.meta.url), windowsHide: true, stdio: "inherit",
      env: { ...process.env, PORT: String(port), SHARED_STATE: "mongo" },
    });
    children.push(child);
    await waitFor(async () => { try { return (await fetch(`http://127.0.0.1:${port}/health`)).ok; } catch { return false; } });
  }
  const users = await User.create(["a", "b"].map((suffix) => ({
    fullName: "Shared instance QA", username: "_qa_nexo_" + randomUUID() + suffix,
    password: "unused-qa-hash", gender: "unspecified",
  })));
  const cookie = (user) => "jwt=" + jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "5m" });
  const online = [[], [], []];
  for (const [index, user, port] of [[0, users[0], 5301], [1, users[1], 5302], [2, users[0], 5302]]) {
    const socket = io(`http://127.0.0.1:${port}`, {
      transports: ["websocket"], autoConnect: false,
      extraHeaders: { Cookie: cookie(user), Origin: process.env.APP_ORIGIN },
    });
    sockets.push(socket);
    socket.on("getOnlineUsers", (list) => { online[index] = list; });
    const connected = event(socket, "connect"); socket.connect(); await connected;
  }
  await waitFor(() => online.every((list) => users.every((user) => list.includes(String(user._id)))));
  const typing = event(sockets[1], "displayTyping");
  sockets[0].emit("typing", { receiverId: String(users[1]._id) });
  assert.equal((await typing)[0].typingId, String(users[0]._id));
  const received = event(sockets[1], "newMessage");
  const response = await fetch(`http://127.0.0.1:5301/api/messages/send/${users[1]._id}`, {
    method: "POST", headers: { Cookie: cookie(users[0]), "Content-Type": "application/json", Origin: process.env.APP_ORIGIN },
    body: JSON.stringify({ text: "Across two instances", clientMessageId: randomUUID() }),
  });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal((await received)[0]._id, saved._id);
  const history = await fetch(`http://127.0.0.1:5302/api/messages/${users[0]._id}`, { headers: { Cookie: cookie(users[1]) } });
  assert.ok((await history.json()).messages.some((message) => message._id === saved._id));
  sockets[0].disconnect();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.ok(online[1].includes(String(users[0]._id)), "The second tab keeps the user online");
  sockets[2].disconnect();
  await waitFor(() => !online[1].includes(String(users[0]._id)));
  console.log("PASS cross-instance messages, persisted history, typing and multi-tab presence");
} finally {
  sockets.forEach((socket) => socket.disconnect());
  children.forEach((child) => child.kill("SIGTERM"));
  await mongoose.disconnect();
}
