import assert from "node:assert/strict";
import fs from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { once } from "node:events";
import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "node:dns";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import Conversation from "../models/conversation.model.js";
import cloudinary from "../config/cloudinary.js";
const require = createRequire(
  new URL("../../frontend/package.json", import.meta.url),
);
const { io } = require("socket.io-client");
dotenv.config();
const origin = process.env.E2E_ORIGIN || "http://127.0.0.1:3002";
const manifestPath = new URL("./.e2e-session.json", import.meta.url);
const uploadedPublicId = (url) => {
  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://res.cloudinary.com");
  const prefix = "/" + process.env.CLOUDINARY_CLOUD_NAME + "/image/upload/";
  assert.ok(parsed.pathname.startsWith(prefix));
  const asset = parsed.pathname.slice(prefix.length);
  assert.match(asset, /^v\d+\//);
  return decodeURIComponent(
    asset.replace(/^v\d+\//, "").replace(/\.[^/.]+$/, ""),
  );
};
let passed = 0;
const pass = (name) => {
  passed++;
  console.log("PASS " + name);
};
const request = async (
  path,
  { cookie, body, method = "GET", headers = {} } = {},
) => {
  const response = await fetch(origin + path, {
    method,
    headers: {
      ...headers,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
    headers: response.headers,
  };
};
const cleanup = async () => {
  if (!fs.existsSync(manifestPath)) return;
  const session = JSON.parse(fs.readFileSync(manifestPath));
  assert.match(session.usernameA, /^_qa_nexo_/);
  assert.match(session.usernameB, /^_qa_nexo_/);
  const ids = [session.idA, session.idB].filter(Boolean);
  if (!ids.length) {
    fs.unlinkSync(manifestPath);
    return;
  }
  if (process.env.DNS_SERVERS)
    dns.setServers(process.env.DNS_SERVERS.split(","));
  await mongoose.connect(process.env.MONGO_DB_URI);
  const owned = await User.find({
    _id: { $in: ids },
    username: { $in: [session.usernameA, session.usernameB] },
  });
  assert.equal(
    owned.length,
    ids.length,
    "Only recorded QA accounts may be removed",
  );
  for (const asset of session.uploadedAssets || []) {
    assert.ok(ids.includes(asset.testUserId));
    assert.equal(uploadedPublicId(asset.url), asset.publicId);
    const result = await cloudinary.uploader.destroy(asset.publicId, {
      invalidate: true,
    });
    assert.ok(["ok", "not found"].includes(result.result));
  }
  await Message.deleteMany({ senderId: { $in: ids }, reciverId: { $in: ids } });
  await Conversation.deleteMany({
    participants: { $all: ids, $size: 2 },
    directKey: { $in: ids.length === 2 ? [[...ids].sort().join(":")] : [] },
    isGroupChat: false,
  });
  await User.deleteMany({
    _id: { $in: ids },
    username: { $in: [session.usernameA, session.usernameB] },
  });
  await mongoose.disconnect();
  fs.unlinkSync(manifestPath);
  console.log(
    "Removed only this run's QA accounts, messages, and conversation.",
  );
};
if (process.argv.includes("--cleanup")) {
  await cleanup();
  process.exit(0);
}
assert.ok(
  !fs.existsSync(manifestPath),
  "Run npm run test:cleanup before starting another QA session.",
);
const run = Date.now();
const session = {
  usernameA: "_qa_nexo_" + run + "_a",
  usernameB: "_qa_nexo_" + run + "_b",
  password: randomBytes(18).toString("hex"),
};
fs.writeFileSync(manifestPath, JSON.stringify(session, null, 2));
const sockets = [];
try {
  const signup = (username, fullName, gender) =>
    request("/api/auth/signup", {
      method: "POST",
      body: {
        username,
        fullName,
        gender,
        password: session.password,
        confirmPassword: session.password,
      },
    });
  let response = await request("/api/users");
  assert.equal(response.status, 401);
  pass("API rejects missing authentication");
  response = await request("/api/users/me", {
    headers: { Authorization: "Bearer invalid-token" },
  });
  assert.equal(response.status, 401);
  pass("API rejects invalid Firebase token");
  response = await request("/api/auth/signup", {
    method: "POST",
    body: {
      username: "unused",
      fullName: "QA",
      gender: "male",
      password: "123456",
      confirmPassword: "different",
    },
  });
  assert.equal(response.status, 400);
  assert.ok(response.body.error);
  pass("Signup rejects password mismatch");
  const a = await signup(session.usernameA, "QA Avery", "male");
  assert.equal(a.status, 201, a.body.error);
  session.idA = a.body._id;
  session.cookieA = a.cookie;
  fs.writeFileSync(manifestPath, JSON.stringify(session, null, 2));
  const b = await signup(session.usernameB, "QA Morgan", "female");
  assert.equal(b.status, 201, b.body.error);
  session.idB = b.body._id;
  session.cookieB = b.cookie;
  fs.writeFileSync(manifestPath, JSON.stringify(session, null, 2));
  pass("Male and female registration with cookies and avatars");
  assert.notEqual(a.body.profilePic, b.body.profilePic);
  assert.equal(a.body.password, undefined);
  pass("Gender defaults differ and passwords stay private");
  response = await signup(session.usernameA, "QA Duplicate", "male");
  assert.equal(response.status, 409);
  pass("Duplicate username gives a clear conflict");
  response = await request("/api/auth/login", {
    method: "POST",
    body: { username: session.usernameA, password: "wrong-password" },
  });
  assert.equal(response.status, 400);
  pass("Wrong password is rejected");
  response = await request("/api/auth/login", {
    method: "POST",
    body: { username: session.usernameA, password: session.password },
  });
  assert.equal(response.status, 200);
  session.cookieA = response.cookie;
  pass("Password login succeeds");
  response = await request("/api/users/me", { cookie: session.cookieA });
  assert.equal(response.status, 200);
  assert.equal(response.body._id, session.idA);
  pass("Session reload resolves the database profile");
  response = await request("/api/users", { cookie: session.cookieA });
  assert.ok(response.body.some((user) => user._id === session.idB));
  assert.ok(!response.body.some((user) => user._id === session.idA));
  assert.ok(response.body.every((user) => !user.password));
  pass("People list excludes self and password hashes");
  response = await request("/api/users/update", {
    method: "PUT",
    cookie: session.cookieA,
    body: { gender: "female", profilePic: "", bio: "Test bio" },
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.gender, "female");
  assert.equal(response.body.profilePic, "");
  pass("Gender change and default avatar reset persist");
  response = await request("/api/users/update", {
    method: "PUT",
    cookie: session.cookieA,
    body: { bio: "" },
  });
  assert.equal(response.body.bio, "");
  pass("Bio can be cleared");
  response = await request("/api/users/update", {
    method: "PUT",
    cookie: session.cookieA,
    body: { gender: "invalid" },
  });
  assert.equal(response.status, 400);
  pass("Invalid gender rejected");
  response = await request("/api/users/update", {
    method: "PUT",
    cookie: session.cookieA,
    body: { username: session.usernameB },
  });
  assert.equal(response.status, 409);
  pass("Profile username conflicts handled");
  const connect = async (cookie, transport = "websocket") =>
    new Promise((resolve, reject) => {
      const client = io(origin, {
        transports: [transport],
        reconnection: false,
        extraHeaders: cookie ? { Cookie: cookie } : {},
      });
      sockets.push(client);
      const timer = setTimeout(() => {
        client.disconnect();
        reject(new Error("Socket connection timed out"));
      }, 7000);
      client.once("connect", () => {
        clearTimeout(timer);
        resolve(client);
      });
      client.once("connect_error", (error) => {
        clearTimeout(timer);
        client.disconnect();
        reject(error);
      });
    });
  await assert.rejects(connect());
  pass("Sockets reject anonymous clients");
  const sa = await connect(session.cookieA, "polling");
  const sb = await connect(session.cookieB);
  pass("Authenticated polling and WebSocket connections succeed");
  const secondA = await connect(session.cookieA);
  const online = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Online event missing")),
      5000,
    );
    sb.once("getOnlineUsers", (users) => {
      clearTimeout(timer);
      resolve(users);
    });
    secondA.disconnect();
  });
  assert.ok(online.includes(session.idA));
  pass("Closing one tab preserves another tab's online status");
  const typing = once(sb, "displayTyping");
  sa.emit("typing", { receiverId: session.idB });
  assert.equal((await typing)[0].typingId, session.idA);
  pass("Typing event reaches intended receiver");
  const incoming = once(sb, "newMessage");
  response = await request("/api/messages/send/" + session.idB, {
    method: "POST",
    cookie: session.cookieA,
    body: { text: "Hello from the integration test" },
  });
  assert.equal(response.status, 201, response.body.error);
  assert.equal((await incoming)[0]._id, response.body._id);
  pass("Message saved and delivered in real time");
  const reply = await request("/api/messages/send/" + session.idA, {
    method: "POST",
    cookie: session.cookieB,
    body: { text: "Reply from QA Morgan" },
  });
  assert.equal(reply.status, 201);
  pass("Recipient can reply");
  response = await request("/api/messages/" + session.idA, {
    cookie: session.cookieB,
  });
  assert.equal(response.body.messages.length, 2);
  assert.equal(
    response.body.messages[0].message,
    "Hello from the integration test",
  );
  pass("History reload includes both directions in order");
  const concurrent = await Promise.all(
    ["Concurrent one", "Concurrent two"].map((text) =>
      request("/api/messages/send/" + session.idB, {
        method: "POST",
        cookie: session.cookieA,
        body: { text },
      }),
    ),
  );
  assert.ok(concurrent.every((result) => result.status === 201));
  response = await request("/api/messages/" + session.idA, {
    cookie: session.cookieB,
  });
  assert.equal(response.body.messages.length, 4);
  pass("Concurrent sends retain every message");
  const key = randomUUID();
  const retryBody = { text: "Idempotent send", clientMessageId: key };
  const firstSend = await request("/api/messages/send/" + session.idB, {
    method: "POST",
    cookie: session.cookieA,
    body: retryBody,
  });
  const replay = await request("/api/messages/send/" + session.idB, {
    method: "POST",
    cookie: session.cookieA,
    body: retryBody,
  });
  assert.equal(firstSend.status, 201);
  assert.equal(replay.status, 200);
  assert.equal(firstSend.body._id, replay.body._id);
  pass("Retrying an acknowledged send returns the original message");
  const collision = await request("/api/messages/send/" + session.idB, {
    method: "POST",
    cookie: session.cookieA,
    body: { ...retryBody, text: "Different content" },
  });
  assert.equal(collision.status, 409);
  pass("Idempotency key reuse for different content is rejected");
  const parallelBody = {
    text: "Concurrent identical retries",
    clientMessageId: randomUUID(),
  };
  const parallel = await Promise.all(
    [1, 2].map(() =>
      request("/api/messages/send/" + session.idB, {
        method: "POST",
        cookie: session.cookieA,
        body: parallelBody,
      }),
    ),
  );
  assert.ok(parallel.every((result) => [200, 201].includes(result.status)));
  assert.equal(parallel[0].body._id, parallel[1].body._id);
  pass("Concurrent identical retries create one database message");
  const delivered = once(sa, "messageReceipt");
  sb.emit("messageReceived");
  assert.ok((await delivered)[0].deliveredAt);
  pass("Recipient acknowledgement produces delivery receipts");
  const receipts = once(sa, "messagesRead");
  response = await request("/api/messages/" + session.idA + "/read", {
    method: "PUT",
    cookie: session.cookieB,
    body: { through: parallel[0].body._id },
  });
  assert.equal(response.status, 200);
  assert.equal((await receipts)[0].readerId, session.idB);
  response = await request("/api/users", { cookie: session.cookieB });
  assert.equal(
    response.body.find((person) => person._id === session.idA).unreadCount,
    0,
  );
  pass("Read receipts clear unread counts and notify the sender");
  response = await request("/api/messages/" + session.idB + "/read", {
    method: "PUT",
    cookie: session.cookieA,
    body: { through: parallel[0].body._id },
  });
  assert.equal(response.status, 404);
  pass("Read receipts cannot mark another recipient's messages");
  const page = await request("/api/messages/" + session.idA + "?limit=2", {
    cookie: session.cookieB,
  });
  assert.equal(page.body.messages.length, 2);
  assert.ok(page.body.hasMore);
  assert.ok(page.body.nextCursor);
  const older = await request(
    "/api/messages/" +
      session.idA +
      "?limit=2&before=" +
      encodeURIComponent(page.body.nextCursor),
    { cookie: session.cookieB },
  );
  assert.equal(older.body.messages.length, 2);
  assert.ok(
    !older.body.messages.some((message) =>
      page.body.messages.some((item) => item._id === message._id),
    ),
  );
  pass("Cursor pagination returns older messages without overlap");
  const oldest = older.body.messages[0];
  const after = Buffer.from(
    JSON.stringify({
      t: new Date(oldest.createdAt).toISOString(),
      i: oldest._id,
    }),
  ).toString("base64url");
  const caughtUp = await request(
    "/api/messages/" + session.idA + "?after=" + after,
    { cookie: session.cookieB },
  );
  assert.ok(caughtUp.body.messages.length > 0);
  pass("After-cursor history retrieves missed reconnect messages");
  response = await request("/api/messages/" + session.idA + "?before=invalid", {
    cookie: session.cookieB,
  });
  assert.equal(response.status, 400);
  response = await request("/api/messages/" + session.idA + "?limit=1000", {
    cookie: session.cookieB,
  });
  assert.equal(response.status, 400);
  pass("Malformed cursors and excessive page sizes are rejected");
  response = await request("/api/users/update", {
    method: "PUT",
    cookie: session.cookieA,
    headers: { Origin: "https://untrusted.invalid" },
    body: { bio: "forbidden" },
  });
  assert.equal(response.status, 403);
  pass("Cross-site writes are rejected");
  response = await request("/api/messages/send/" + session.idB, {
    method: "POST",
    cookie: session.cookieA,
    body: { text: "  " },
  });
  assert.equal(response.status, 400);
  pass("Empty messages rejected");
  response = await request("/api/messages/send/not-an-id", {
    method: "POST",
    cookie: session.cookieA,
    body: { text: "invalid" },
  });
  assert.equal(response.status, 400);
  pass("Invalid recipient rejected");
  response = await request("/api/messages/send/" + session.idA, {
    method: "POST",
    cookie: session.cookieA,
    body: { text: "self" },
  });
  assert.equal(response.status, 400);
  pass("Self-messaging rejected");
  if (process.argv.includes("--uploads")) {
    assert.ok(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET,
      "Cloudinary credentials are required for --uploads",
    );
    const image =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const record = (url) => {
      session.uploadedAssets ||= [];
      session.uploadedAssets.push({
        url,
        publicId: uploadedPublicId(url),
        testUserId: session.idA,
      });
      fs.writeFileSync(manifestPath, JSON.stringify(session, null, 2));
    };
    response = await request("/api/users/update", {
      method: "PUT",
      cookie: session.cookieA,
      body: { profilePic: image },
    });
    assert.equal(response.status, 200, response.body.error);
    record(response.body.profilePic);
    assert.ok((await fetch(response.body.profilePic)).ok);
    const profile = await request("/api/users/me", { cookie: session.cookieA });
    assert.equal(profile.body.profilePic, response.body.profilePic);
    pass(
      "Profile image uploads, is publicly deliverable, and persists on reload",
    );
    const incomingImage = once(sb, "newMessage");
    response = await request("/api/messages/send/" + session.idB, {
      method: "POST",
      cookie: session.cookieA,
      body: { text: "QA image upload", image },
    });
    assert.equal(response.status, 201, response.body.error);
    record(response.body.image);
    assert.equal((await incomingImage)[0].image, response.body.image);
    assert.ok((await fetch(response.body.image)).ok);
    pass("Message image uploads and arrives in real time");
    const history = await request("/api/messages/" + session.idA, {
      cookie: session.cookieB,
    });
    assert.ok(
      history.body.messages.some(
        (message) =>
          message._id === response.body._id &&
          message.image === response.body.image,
      ),
    );
    pass("Image message remains in reloaded history");
  }
  if (!process.env.CLOUDINARY_API_KEY) {
    const image =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lHkAAAAASUVORK5CYII=";
    response = await request("/api/messages/send/" + session.idB, {
      method: "POST",
      cookie: session.cookieA,
      body: { text: "Draft remains on failure", image },
    });
    assert.equal(response.status, 503);
    pass("Unconfigured message uploads fail clearly");
    response = await request("/api/users/update", {
      method: "PUT",
      cookie: session.cookieA,
      body: { profilePic: image },
    });
    assert.equal(response.status, 503);
    pass("Unconfigured profile uploads fail clearly");
  }
  response = await request("/api/auth/logout", {
    method: "POST",
    cookie: session.cookieA,
  });
  assert.equal(response.status, 200);
  assert.match(response.cookie, /jwt=/);
  pass("Logout clears the session cookie");
  fs.writeFileSync(manifestPath, JSON.stringify(session, null, 2));
  console.log(
    "Integration checks passed: " +
      passed +
      (process.argv.includes("--keep-accounts")
        ? ". QA accounts retained for browser checks."
        : "."),
  );
} catch (error) {
  console.error("FAIL " + error.message);
  process.exitCode = 1;
} finally {
  for (const socket of sockets) socket.disconnect();
  if (!process.argv.includes("--keep-accounts")) await cleanup();
}
