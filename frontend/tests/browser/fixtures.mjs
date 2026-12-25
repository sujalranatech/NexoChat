import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../../../backend/package.json", import.meta.url),
);
const mongoose = require("mongoose");
export { expect };
export const test = base.extend({
  qa: async ({ browser, page, context, request }, use, testInfo) => {
    if (!process.env.MONGO_DB_URI?.includes("nexochat_qa_"))
      throw new Error("Run npm run test:all to use an isolated QA database.");
    const suffix = randomUUID().replaceAll("-", ""),
      password = "Qa-" + randomUUID(),
      accounts = [];
    const create = async (letter, name, gender) => {
      const username = "_qa_browser_" + suffix + letter;
      const response = await request.post("/api/auth/signup", {
        data: {
          fullName: name,
          username,
          password,
          confirmPassword: password,
          gender,
        },
      });
      expect(response.status(), await response.text()).toBe(201);
      const user = await response.json();
      accounts.push(user);
      return { ...user, password };
    };
    let other;
    try {
      const a = await create("a", "QA Avery", "male"),
        b = await create("b", "QA Morgan", "female");
      const options = testInfo.project.use;
      other = await browser.newContext({
        baseURL: process.env.E2E_ORIGIN,
        viewport: options.viewport,
        isMobile: options.isMobile,
        hasTouch: options.hasTouch,
        userAgent: options.userAgent,
        deviceScaleFactor: options.deviceScaleFactor,
      });
      const otherPage = await other.newPage();
      const login = async (target, user) => {
        await target.goto("/login");
        await target
          .getByLabel("Username", { exact: true })
          .fill(user.username);
        await target.getByLabel("Password", { exact: true }).fill(password);
        await target
          .getByRole("button", { name: "Sign in", exact: true })
          .click();
        await expect(
          target.getByRole("heading", { name: "Messages", exact: true }),
        ).toBeVisible();
      };
      await login(page, a);
      await login(otherPage, b);
      await page.reload();
      await expect(page.getByTestId("conversation-" + b._id)).toBeVisible();
      await use({
        a: page,
        b: otherPage,
        userA: a,
        userB: b,
        contextA: context,
        contextB: other,
        login,
      });
    } finally {
      await other?.close();
      if (accounts.length) {
        await mongoose.connect(process.env.MONGO_DB_URI);
        const User = (await import("../../../backend/models/user.model.js"))
          .default;
        const Message = (
          await import("../../../backend/models/message.model.js")
        ).default;
        const Conversation = (
          await import("../../../backend/models/conversation.model.js")
        ).default;
        const ids = accounts.map((account) => account._id);
        const owned = await User.find({
          _id: { $in: ids },
          username: { $regex: "^_qa_browser_" + suffix },
        });
        if (owned.length !== ids.length)
          throw new Error("Refusing cleanup: QA account mismatch");
        const messages = await Message.find({
          senderId: { $in: ids },
          reciverId: { $in: ids },
        });
        const images = [
          ...new Set(
            [
              ...owned.map((user) => user.profilePic),
              ...messages.map((message) => message.image),
            ].filter((url) =>
              url?.startsWith(
                "https://res.cloudinary.com/" +
                  process.env.CLOUDINARY_CLOUD_NAME +
                  "/image/upload/",
              ),
            ),
          ),
        ];
        if (images.length) {
          const cloudinary = require("cloudinary").v2;
          cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
          });
          for (const url of images) {
            const asset = new URL(url).pathname
              .split("/image/upload/")[1]
              .replace(/^v\d+\//, "")
              .replace(/\.[^/.]+$/, "");
            await cloudinary.uploader.destroy(decodeURIComponent(asset), {
              invalidate: true,
            });
          }
        }
        await Message.deleteMany({
          senderId: { $in: ids },
          reciverId: { $in: ids },
        });
        if (ids.length === 2)
          await Conversation.deleteMany({
            directKey: [...ids].sort().join(":"),
          });
        await User.deleteMany({
          _id: { $in: ids },
          username: { $regex: "^_qa_browser_" + suffix },
        });
        await mongoose.disconnect();
      }
    }
  },
});
