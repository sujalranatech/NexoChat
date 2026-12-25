import assert from "node:assert/strict";
import { test } from "node:test";
import User from "../models/user.model.js";
import { updateUserProfile } from "../controllers/user.controller.js";
const response = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});
test("profile saves gender, avatar reset, and an empty bio together", async (t) => {
  let saved = false;
  const user = {
    _id: "qa-user",
    gender: "unspecified",
    profilePic: "https://example.com/photo.png",
    bio: "Old bio",
    save: async () => {
      saved = true;
    },
  };
  t.mock.method(User, "findById", async () => user);
  const res = response();
  await updateUserProfile(
    {
      user: { _id: "qa-user" },
      body: { gender: "female", profilePic: "", bio: "" },
    },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.gender, "female");
  assert.equal(res.body.profilePic, "");
  assert.equal(res.body.bio, "");
  assert.ok(saved);
});
test("invalid profile inputs are rejected before any database writes", async (t) => {
  const find = t.mock.method(User, "findById", async () => {
    throw new Error("Database must not be touched");
  });
  for (const body of [
    { gender: "invalid" },
    { fullName: "  " },
    { profilePic: null },
    { bio: "x".repeat(301) },
  ]) {
    const res = response();
    await updateUserProfile({ user: { _id: "qa-user" }, body }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(find.mock.callCount(), 0);
});
test("saving gender alone preserves an existing Google photo", async (t) => {
  const user = {
    _id: "qa-user",
    gender: "unspecified",
    profilePic: "https://example.com/google.png",
    save: async () => {},
  };
  t.mock.method(User, "findById", async () => user);
  const res = response();
  await updateUserProfile(
    { user: { _id: "qa-user" }, body: { gender: "male" } },
    res,
  );
  assert.equal(res.body.profilePic, "https://example.com/google.png");
  assert.equal(res.body.gender, "male");
});
