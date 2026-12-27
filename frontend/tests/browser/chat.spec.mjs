import { test, expect } from "./fixtures.mjs";
import { randomUUID } from "node:crypto";
const open = async (page, id) => page.getByTestId("conversation-" + id).click();
const send = async (page, text) => {
  await page.getByRole("textbox", { name: "Message", exact: true }).fill(text);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
};
test("inbox previews, typing, unread counts, and read receipts update live", async ({
  qa,
}) => {
  const { a, b, userA, userB } = qa;
  await open(a, userB._id);
  await a
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Hello from Avery");
  await expect(
    b
      .getByTestId("conversation-" + userA._id)
      .getByText("Typing…", { exact: true }),
  ).toBeVisible();
  await a.getByRole("button", { name: "Send message", exact: true }).click();
  const row = b.getByTestId("conversation-" + userA._id);
  await expect(
    row.getByText("Hello from Avery", { exact: true }),
  ).toBeVisible();
  await expect(row.getByLabel("1 unread messages")).toBeVisible();
  await open(b, userA._id);
  await expect(
    b.getByRole("log").getByRole("separator", { name: "Today" }),
  ).toHaveCount(1);
  await expect(
    b.getByRole("log").getByText("Hello from Avery", { exact: true }),
  ).toBeVisible();
  await expect(a.locator('article[data-status="Read"]')).toHaveCount(1);
  await a.reload();
  await expect(
    a.getByRole("log").getByText("Hello from Avery", { exact: true }),
  ).toBeVisible();
  await expect(a.locator('article[data-status="Read"]')).toHaveCount(1);
  await send(a, "Second message");
  await expect(a.getByRole("log").locator("article")).toHaveCount(2);
  const boxes = await a
    .getByRole("log")
    .locator('article, [role="separator"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: rect.height };
      }),
    );
  for (let i = 0; i < boxes.length; i++) {
    expect(boxes[i].height).toBeGreaterThan(0);
    if (i > 0) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
  }
});
test("failed sends can be retried without duplicates", async ({ qa }) => {
  const { a, userB } = qa;
  await open(a, userB._id);
  let attempts = 0;
  await a.route("**/api/messages/send/**", (route) =>
    ++attempts === 1 ? route.abort("failed") : route.continue(),
  );
  await send(a, "Retry this message");
  await expect(a.locator('article[data-status="Failed"]')).toHaveCount(1);
  await a.getByRole("button", { name: "Retry message", exact: true }).click();
  await expect(a.locator('article[data-status="Failed"]')).toHaveCount(0);
  await expect(
    a.getByRole("log").getByText("Retry this message", { exact: true }),
  ).toHaveCount(1);
  await expect
    .poll(async () => {
      const data = await (
        await a.request.get("/api/messages/" + userB._id)
      ).json();
      return data.messages.filter(
        (message) => message.message === "Retry this message",
      ).length;
    })
    .toBe(1);
});
test("history loads in pages and older-message scrolling preserves the viewport", async ({
  qa,
}) => {
  const { a, b, userA, userB } = qa;
  for (let i = 0; i < 35; i++) {
    const response = await a.request.post("/api/messages/send/" + userB._id, {
      data: {
        text: "History " + String(i).padStart(2, "0"),
        clientMessageId: randomUUID(),
      },
    });
    expect(response.status()).toBe(201);
  }
  await open(a, userB._id);
  await expect(a.getByRole("log").locator("article")).toHaveCount(30);
  await expect(
    a.getByRole("button", { name: "Load older messages", exact: true }),
  ).toBeVisible();
  const latest = await (await a.request.get("/api/messages/" + userB._id)).json();
  let releaseOlder, requestedOlder;
  const olderRequested = new Promise((resolve) => { requestedOlder = resolve; });
  const olderRelease = new Promise((resolve) => { releaseOlder = resolve; });
  await a.route(/\/api\/messages\/[^/?]+\?before=/, async (route) => {
    requestedOlder();
    await olderRelease;
    await route.continue();
  });
  await a.getByRole("log").evaluate((element) => {
    element.scrollTop = 0;
  });
  await olderRequested;
  const firstRow = a.getByRole("log").locator("article").first();
  const anchorId = await firstRow.getAttribute("data-message-id");
  const anchorTop = await firstRow.evaluate((row) => row.getBoundingClientRect().top);
  try {
    const receipt = await b.request.put("/api/messages/" + userA._id + "/read", {
      data: { through: latest.messages.at(-1)._id },
    });
    expect(receipt.status()).toBe(200);
    await expect(a.getByLabel("Message status: Read", { exact: true })).toHaveCount(30);
  } finally {
    releaseOlder();
  }
  await expect(a.getByRole("log").locator("article")).toHaveCount(35);
  await expect(
    a.getByRole("button", { name: "Load older messages", exact: true }),
  ).toHaveCount(0);
  expect(
    await a.getByRole("log").evaluate((element) => element.scrollTop),
  ).toBeGreaterThan(0);
  const restoredTop = await a.locator('[data-message-id="' + anchorId + '"]')
    .evaluate((row) => row.getBoundingClientRect().top);
  expect(Math.abs(restoredTop - anchorTop)).toBeLessThan(2);
});
test("reconnect retrieves messages sent during an offline period", async ({
  qa,
}) => {
  const { a, b, userA, userB, contextA } = qa;
  await open(a, userB._id);
  await send(a, "Before going offline");
  await expect(
    a.getByRole("log").getByText("Before going offline", { exact: true }),
  ).toBeVisible();
  await contextA.setOffline(true);
  await expect(
    a.getByRole("status").filter({ hasText: "Reconnecting" }),
  ).toBeVisible();
  const response = await b.request.post("/api/messages/send/" + userA._id, {
    data: { text: "While you were offline", clientMessageId: randomUUID() },
  });
  expect(response.status()).toBe(201);
  await contextA.setOffline(false);
  await expect(
    a.getByRole("log").getByText("While you were offline", { exact: true }),
  ).toBeVisible();
});
test("profile gender, avatar reset, theme, and session survive refresh", async ({
  qa,
}) => {
  const { a } = qa;
  await a.goto("/settings");
  await a.getByRole("radio", { name: "Female", exact: true }).check();
  await a
    .getByRole("button", { name: "Use default avatar", exact: true })
    .click();
  await a
    .getByLabel("About you · optional", { exact: true })
    .fill("Persistent QA bio");
  await a.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    a.getByText("Your changes are saved.", { exact: true }),
  ).toBeVisible();
  const oldTheme = await a.locator("html").getAttribute("data-theme");
  await a.getByRole("button", { name: /Switch to .* appearance/ }).click();
  await a.reload();
  await expect(
    a.getByRole("radio", { name: "Female", exact: true }),
  ).toBeChecked();
  await expect(
    a.getByLabel("About you · optional", { exact: true }),
  ).toHaveValue("Persistent QA bio");
  await expect(a.locator(".profile-avatar img")).toHaveAttribute(
    "src",
    /beautiful-latin-woman/,
  );
  expect(await a.locator("html").getAttribute("data-theme")).not.toBe(oldTheme);
  expect(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
});
test("switching between two chats never mixes messages or avatars", async ({
  qa,
  playwright,
}) => {
  const { a, b, userA, userB } = qa;
  const anon = await playwright.request.newContext({
    baseURL: process.env.E2E_ORIGIN,
  });
  let userC;
  try {
    const password = "Qa-" + randomUUID();
    const usernameC = "_qa_browser_c_" + randomUUID().replaceAll("-", "");
    const res = await anon.post("/api/auth/signup", {
      data: {
        fullName: "QA Charlie",
        username: usernameC,
        password,
        confirmPassword: password,
        gender: "male",
      },
    });
    expect(res.status()).toBe(201);
    userC = await res.json();
  } finally {
    await anon.dispose();
  }
  await b.request.post("/api/messages/send/" + userA._id, {
    data: { text: "Only from Morgan", clientMessageId: randomUUID() },
  });
  await a.reload();
  await open(a, userC._id);
  await send(a, "Only for Charlie 1");
  await send(a, "Only for Charlie 2");
  await expect(a.getByRole("log").locator("article")).toHaveCount(2);
  const back = a.getByRole("button", { name: "Back to conversations" });
  if (await back.isVisible()) await back.click();
  await open(a, userB._id);
  await expect(a.getByRole("log").locator("article")).toHaveCount(1);
  await expect(a.getByRole("log")).toContainText("Only from Morgan");
  await expect(a.getByRole("log")).not.toContainText("Only for Charlie");
  if (await back.isVisible()) await back.click();
  await open(a, userC._id);
  await expect(a.getByRole("log").locator("article")).toHaveCount(2);
  await expect(a.getByRole("log")).toContainText("Only for Charlie 1");
  await expect(a.getByRole("log")).not.toContainText("Only from Morgan");
});
test("logout and validation errors work without leaking the previous chat", async ({
  qa,
}) => {
  const { a, userA } = qa;
  await a.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    a.getByRole("heading", { name: "Welcome back.", exact: true }),
  ).toBeVisible();
  await a.getByLabel("Username", { exact: true }).fill(userA.username);
  await a.getByLabel("Password", { exact: true }).fill("wrong-password");
  await a.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(a.getByRole("alert")).toContainText(
    "Incorrect username or password",
  );
  await a.getByRole("link", { name: "Create an account", exact: true }).click();
  await a.getByLabel("Full name", { exact: true }).fill("QA Validation");
  await a.getByLabel("Username", { exact: true }).fill("qa_not_created");
  await a.getByLabel("Password", { exact: true }).fill("FirstPassword");
  await a.getByLabel("Confirm password", { exact: true }).fill("OtherPassword");
  await a.getByRole("radio", { name: "Male", exact: true }).check();
  await a.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(a.getByRole("alert")).toContainText("Passwords do not match");
});
test("real profile and message images upload and survive reload", async ({
  qa,
}) => {
  test.skip(
    process.env.E2E_UPLOADS !== "1",
    "Run test:all -- --uploads with Cloudinary configured.",
  );
  const { a, userB } = qa;
  const image = {
    name: "qa.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  await a.goto("/settings");
  await a.getByLabel("Profile photo", { exact: true }).setInputFiles(image);
  await a.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    a.getByText("Your changes are saved.", { exact: true }),
  ).toBeVisible();
  await a.reload();
  await expect(a.locator(".profile-avatar img")).toHaveAttribute(
    "src",
    /res.cloudinary.com/,
  );
  await a.goto("/");
  await open(a, userB._id);
  await a
    .getByLabel("Choose image attachment", { exact: true })
    .setInputFiles(image);
  await a.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    a.getByRole("log").getByAltText("Message attachment"),
  ).toHaveAttribute("src", /res.cloudinary.com/);
  await a.reload();
  await expect(
    a.getByRole("log").getByAltText("Message attachment"),
  ).toHaveAttribute("src", /res.cloudinary.com/);
});
