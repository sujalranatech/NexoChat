import assert from "node:assert/strict";
import { test } from "node:test";
import User from "../models/user.model.js";
import { login } from "../controllers/auth.controller.js";

test("Google profiles retain their Firebase identity and validate without a password", async () => {
  const user = new User({
    firebaseUid: "firebase-test-user",
    fullName: "Test User",
    username: "google_firebase-test-user",
    gender: "unspecified",
  });
  await user.validate();
  assert.equal(user.toObject().firebaseUid, "firebase-test-user");
  assert.equal(user.password, undefined);
  assert.ok(
    User.schema
      .indexes()
      .some(
        ([fields, options]) =>
          fields.firebaseUid === 1 && options.unique && options.sparse,
      ),
  );
});

test("local accounts still require a password", async () => {
  const user = new User({
    fullName: "Local User",
    username: "local",
    gender: "male",
  });
  await assert.rejects(user.validate(), (error) =>
    Boolean(error.errors.password),
  );
});

test("local passwords retain the minimum length constraint", async () => {
  const user = new User({
    fullName: "Local User",
    username: "local",
    gender: "female",
    password: "short",
  });
  await assert.rejects(user.validate(), (error) =>
    Boolean(error.errors.password),
  );
});

test("valid local accounts still pass validation", async () => {
  await new User({
    fullName: "Local User",
    username: "local",
    gender: "male",
    password: "hashed-password",
  }).validate();
});

test("password login rejects a Google account without passing an absent hash to bcrypt", async (t) => {
  t.mock.method(User, "findOne", async () => ({
    firebaseUid: "firebase-test-user",
  }));
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await login(
    { body: { username: "google_firebase-test-user", password: "anything" } },
    res,
  );
  assert.equal(res.statusCode, 400);
  assert.ok(res.body.error);
});
