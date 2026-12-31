import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(path.join(root, "backend/package.json"));
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const temp = path.join(root, "backend/node_modules/.cache/qa-tmp");
fs.mkdirSync(temp, { recursive: true });
process.env.TEMP = temp;
process.env.TMP = temp;
const children = [];
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (cwd, args, env) =>
  new Promise((resolve, reject) => {
    const child = spawn(npm, args, {
      cwd: path.join(root, cwd),
      env,
      stdio: "inherit",
      shell: process.platform === "win32",
      windowsHide: true,
    });
    children.push(child);
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(args.join(" ") + " failed (" + code + ")")),
    );
    child.once("error", reject);
  });
const serve = (cwd, args, env) => {
  const child = spawn(process.execPath, args, {
    cwd: path.join(root, cwd),
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  children.push(child);
  return child;
};
const ready = async (url) => {
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* Starting. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Server did not become ready: " + url);
};
let replica;
try {
  replica = await MongoMemoryReplSet.create({
    binary: {
      version: "7.0.24",
      downloadDir: path.join(
        root,
        "backend/node_modules/.cache/mongodb-binaries",
      ),
    },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const secrets =
    require("dotenv").config({
      path: path.join(root, "backend/.env"),
      quiet: true,
    }).parsed || {};
  const env = {
    ...secrets,
    ...process.env,
    API_RATE_LIMIT: "2000",
    APP_ORIGIN: "http://127.0.0.1:3100",
    E2E_UPLOADS: process.argv.includes("--uploads") ? "1" : "0",
    NODE_ENV: "test",
    MONGO_DB_URI: replica.getUri(
      "nexochat_qa_" + randomUUID().replaceAll("-", ""),
    ),
    JWT_SECRET: randomBytes(32).toString("hex"),
    FIREBASE_PROJECT_ID: "nexochat-qa",
    // Password-based QA does not contact Firebase; never use the production key.
    VITE_FIREBASE_API_KEY: "nexochat-test-only-api-key",
    DNS_SERVERS: "",
    PORT: "5100",
    E2E_ORIGIN: "http://127.0.0.1:3100",
    E2E_API_ORIGIN: "http://127.0.0.1:5100",
    API_PROXY_TARGET: "http://127.0.0.1:5100",
    E2E_SERVERS_RUNNING: "1",
  };
  console.log(
    "Running verification on an isolated temporary MongoDB replica set.",
  );
  await run("frontend", ["run", "lint"], env);
  await run("frontend", ["test"], env);
  await run("backend", ["test"], env);
  await run("frontend", ["run", "build"], { ...env, NODE_ENV: "production" });
  const production = serve("backend", ["server.js"], {
    ...env,
    NODE_ENV: "production",
    APP_ORIGIN: "https://chat.example.test",
    PORT: "5200",
  });
  await ready("http://127.0.0.1:5200/health");
  const document = await fetch("http://127.0.0.1:5200/");
  assert.ok((await document.text()).includes('<div id="root"></div>'));
  assert.equal(
    document.headers.get("cross-origin-opener-policy"),
    "same-origin-allow-popups",
  );
  assert.ok(
    document.headers
      .get("content-security-policy")
      .includes("https://*.firebaseapp.com"),
  );
  production.kill("SIGTERM");
  console.log(
    "Production startup, built frontend delivery, CSP, and Google popup headers passed.",
  );
  serve("backend", ["server.js"], env);
  serve(
    "frontend",
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "3100",
      "--strictPort",
    ],
    env,
  );
  await Promise.all([
    ready(env.E2E_API_ORIGIN + "/health"),
    ready(env.E2E_ORIGIN),
  ]);
  await run(
    "backend",
    [
      "run",
      "test:integration",
      ...(process.argv.includes("--uploads") ? ["--", "--uploads"] : []),
    ],
    env,
  );
  await run("frontend", ["run", "test:browser"], env);
  await new Promise((resolve, reject) => {
    const child = serve("backend", ["tests/multi-instance.mjs"], env);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error("Multi-instance verification failed")));
    child.once("error", reject);
  });
  console.log("All verification stages passed.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode === null) child.kill("SIGTERM");
  }
  if (replica) await replica.stop();
}
