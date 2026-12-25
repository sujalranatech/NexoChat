import assert from "node:assert/strict";
import { test } from "node:test";
import { createConversationStore } from "../src/zustand/useConversation.js";

const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};
const people = [{ _id: "recipient", fullName: "Fresh server profile" }];

test("refresh restores the selected conversation but reloads messages from the server", () => {
  const storage = memoryStorage();
  const before = createConversationStore(storage);
  before.getState().setOwner("signed-in-user");
  before
    .getState()
    .setSelectedConversation({ _id: "recipient", fullName: "Old profile" });
  before
    .getState()
    .setMessages([{ _id: "sent-message", message: "Private text" }]);
  assert.deepEqual([...storage.values.values()], ["recipient"]);
  const after = createConversationStore(storage);
  after.getState().setOwner("signed-in-user");
  after.getState().restoreConversation("signed-in-user", people);
  assert.equal(
    after.getState().selectedConversation.fullName,
    "Fresh server profile",
  );
  assert.deepEqual(after.getState().messages, []);
});

test("another account cannot restore the previous account's conversation", () => {
  const storage = memoryStorage();
  const store = createConversationStore(storage);
  store.getState().setOwner("first-user");
  store.getState().setSelectedConversation(people[0]);
  store.getState().setOwner("second-user");
  store.getState().restoreConversation("second-user", people);
  assert.equal(store.getState().selectedConversation, null);
});

test("an obsolete user-list response cannot change the new account's selection", () => {
  const store = createConversationStore(memoryStorage());
  store.getState().setOwner("first-user");
  store.getState().setSelectedConversation(people[0]);
  store.getState().setOwner("second-user");
  store.getState().restoreConversation("first-user", people);
  assert.equal(store.getState().selectedConversation, null);
});

test("unavailable recipients are removed from the remembered selection", () => {
  const storage = memoryStorage();
  const store = createConversationStore(storage);
  store.getState().setOwner("signed-in-user");
  store.getState().setSelectedConversation(people[0]);
  store.getState().restoreConversation("signed-in-user", []);
  assert.equal(store.getState().selectedConversation, null);
  assert.equal(storage.values.size, 0);
});

test("back navigation or logout clears the remembered conversation", () => {
  const storage = memoryStorage();
  const store = createConversationStore(storage);
  store.getState().setOwner("signed-in-user");
  store.getState().setSelectedConversation(people[0]);
  store.getState().setSelectedConversation(null);
  const after = createConversationStore(storage);
  after.getState().setOwner("signed-in-user");
  after.getState().restoreConversation("signed-in-user", people);
  assert.equal(after.getState().selectedConversation, null);
});

test("disabled browser storage does not prevent chat selection", () => {
  const storage = {
    getItem() {
      throw new Error("Blocked");
    },
    setItem() {
      throw new Error("Blocked");
    },
    removeItem() {
      throw new Error("Blocked");
    },
  };
  const store = createConversationStore(storage);
  store.getState().setOwner("signed-in-user");
  store.getState().restoreConversation("signed-in-user", people);
  store.getState().setSelectedConversation(people[0]);
  assert.equal(store.getState().selectedConversation._id, "recipient");
});
