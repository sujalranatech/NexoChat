import "dotenv/config";
import admin from "firebase-admin";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const defaultPath = fileURLToPath(
  new URL("../config/serviceAccountKey.json", import.meta.url),
);
if (!admin.apps.length) {
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || defaultPath;
  const credential = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))
    : fs.existsSync(path)
    ? admin.credential.cert(JSON.parse(fs.readFileSync(path, "utf8")))
    : admin.credential.applicationDefault();
  admin.initializeApp({
    credential,
    ...(process.env.FIREBASE_PROJECT_ID
      ? { projectId: process.env.FIREBASE_PROJECT_ID }
      : {}),
  });
}
export const adminAuth = admin.auth();
