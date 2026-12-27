import { test } from "node:test";
import assert from "node:assert/strict";
import { createConversationStore } from "../src/zustand/useConversation.js";
import { mergeMessages } from "../src/utils/messageState.js";
import { extractTime, formatMessageDate } from "../src/utils/extractTime.js";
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
test("mergeMessages prunes resolved pendingMessages so switching chats does not resurrect failed drafts", () => {
  const store = createConversationStore();
  store.getState().setOwner("a");
  store.getState().setSelectedConversation({ _id: "b" });
  store.getState().queueMessage({
    ...message,
    _id: "pending:client-123",
    status: "sending",
    payload: { text: "Hello" },
  });
  store.getState().failMessage("client-123", "Offline");
  store.getState().mergeMessages([message]);
  assert.equal(store.getState().pendingMessages.length, 0);
  store.getState().setSelectedConversation({ _id: "c" });
  store.getState().setSelectedConversation({ _id: "b" });
  assert.equal(store.getState().messages.length, 0);
});
test("extractTime returns empty string for invalid or missing dates", () => {
  assert.equal(extractTime(""), "");
  assert.equal(extractTime(null), "");
  assert.equal(extractTime("not-a-date"), "");
  assert.match(extractTime(now), /^\d{2}:\d{2}$/);
});
test("formatMessageDate returns Today, Yesterday, and formatted dates", () => {
  const ref = new Date(2026, 11, 27, 18, 0, 0);
  const todayMsg = new Date(2026, 11, 27, 9, 15, 0).toISOString();
  const yesterdayMsg = new Date(2026, 11, 26, 23, 30, 0).toISOString();
  const olderMsg = new Date(2026, 11, 20, 14, 0, 0).toISOString();
  assert.equal(formatMessageDate(todayMsg, ref), "Today");
  assert.equal(formatMessageDate(yesterdayMsg, ref), "Yesterday");
  assert.equal(
    formatMessageDate(olderMsg, ref),
    new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(olderMsg)),
  );
  assert.equal(formatMessageDate("", ref), "");
  assert.equal(formatMessageDate("invalid", ref), "");
});
test("mergeMessages ignores responses for another conversation and scopes to active peer", () => {
  const store = createConversationStore();
  store.getState().setOwner("a");
  store.getState().setSelectedConversation({ _id: "b" });
  store.getState().mergeMessages([message], "b");
  assert.equal(store.getState().messages.length, 1);
  store.getState().setSelectedConversation({ _id: "c" });
  assert.equal(store.getState().messages.length, 0);
  // Stale response from conversation "b" arriving while viewing "c" must be ignored.
  store.getState().mergeMessages([message], "b");
  assert.equal(store.getState().messages.length, 0);
  // Mixed payload without peerId still filters out messages not belonging to "c".
  store.getState().mergeMessages([
    message,
    { _id: "server-2", senderId: "a", reciverId: "c", message: "For C", createdAt: now },
  ]);
  assert.deepEqual(
    store.getState().messages.map((m) => m.message),
    ["For C"],
  );
});
