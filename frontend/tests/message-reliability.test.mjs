import { test } from "node:test";
import assert from "node:assert/strict";
import { createConversationStore } from "../src/zustand/useConversation.js";
import { mergeMessages } from "../src/utils/messageState.js";
const now = new Date().toISOString(),
  message = {
    _id: "server-1",
    senderId: "a",
    reciverId: "b",
    clientMessageId: "client-123",
    message: "Hello",
    createdAt: now,
  };
test("socket and HTTP acknowledgements replace one pending message without duplicates", () => {
  const store = createConversationStore();
  store.getState().setOwner("a");
  store.getState().setSelectedConversation({ _id: "b" });
  store
    .getState()
    .queueMessage({
      ...message,
      _id: "pending:client-123",
      status: "sending",
      payload: { text: "Hello" },
    });
  store.getState().receiveMessage(message);
  store.getState().receiveMessage(message);
  assert.equal(store.getState().messages.length, 1);
  assert.equal(store.getState().messages[0]._id, "server-1");
  assert.equal(store.getState().pendingMessages.length, 0);
});
test("receipts are not undone by an older HTTP acknowledgement", () => {
  const merged = mergeMessages(
    [{ ...message, readAt: now, deliveredAt: now }],
    [{ ...message, readAt: null, deliveredAt: null }],
  );
  assert.equal(merged[0].readAt, now);
  assert.equal(merged[0].deliveredAt, now);
});
test("background messages update unread counts only once and move the inbox to the top", () => {
  const store = createConversationStore();
  store.getState().setOwner("b");
  store.getState().setInbox([
    { _id: "a", fullName: "Avery", unreadCount: 0 },
    { _id: "c", fullName: "Chris", unreadCount: 0 },
  ]);
  store.getState().receiveMessage(message);
  store.getState().receiveMessage(message);
  assert.equal(store.getState().inbox[0]._id, "a");
  assert.equal(store.getState().inbox[0].unreadCount, 1);
});
test("failed optimistic messages survive switching away and back for retry", () => {
  const store = createConversationStore();
  store.getState().setOwner("a");
  store.getState().setSelectedConversation({ _id: "b" });
  store
    .getState()
    .queueMessage({
      ...message,
      _id: "pending:client-123",
      status: "sending",
      payload: { text: "Hello" },
    });
  store.getState().failMessage("client-123", "Offline");
  store.getState().setSelectedConversation({ _id: "c" });
  store.getState().setSelectedConversation({ _id: "b" });
  assert.equal(store.getState().messages[0].status, "failed");
  assert.equal(store.getState().messages[0].clientMessageId, "client-123");
});
