import { create } from "zustand";
import {
  mergeMessages,
  compareMessages,
  inboxOrder,
} from "../utils/messageState.js";
const selectionKey = (owner) => "nexochat:last-conversation:" + owner;
export const createConversationStore = (storage) => {
  const read = (owner) => {
    try {
      return storage?.getItem(selectionKey(owner));
    } catch {
      return null;
    }
  };
  const remember = (owner, id) => {
    if (!owner) return;
    try {
      if (id) storage?.setItem(selectionKey(owner), id);
      else storage?.removeItem(selectionKey(owner));
    } catch {
      /* Optional storage. */
    }
  };
  return create((set, get) => ({
    ownerId: null,
    selectedConversation: null,
    messages: [],
    pendingMessages: [],
    inbox: [],
    syncRevision: 0,
    setOwner: (ownerId) => {
      if (get().ownerId !== ownerId)
        set({
          ownerId,
          selectedConversation: null,
          messages: [],
          pendingMessages: [],
          inbox: [],
          syncRevision: 0,
        });
    },
    restoreConversation: (ownerId, people) => {
      if (get().ownerId !== ownerId) return;
      const id = get().selectedConversation?._id || read(ownerId);
      if (!id) return;
      const selectedConversation = people.find((person) => person._id === id);
      if (selectedConversation) set({ selectedConversation });
      else {
        remember(ownerId, null);
        set({ selectedConversation: null, messages: [] });
      }
    },
    setInbox: (inbox) => set({ inbox: [...inbox].sort(inboxOrder) }),
    requestSync: () =>
      set((state) => ({ syncRevision: state.syncRevision + 1 })),
    setSelectedConversation: (selectedConversation) => {
      remember(get().ownerId, selectedConversation?._id);
      if (get().selectedConversation?._id !== selectedConversation?._id)
        set({
          selectedConversation,
          messages: get().pendingMessages.filter(
            (item) => item.reciverId === selectedConversation?._id,
          ),
        });
    },
    setMessages: (update) =>
      set((state) => ({
        messages:
          typeof update === "function" ? update(state.messages) : update,
      })),
    mergeMessages: (incoming, peerId) =>
      set((state) => {
        const activePeer = state.selectedConversation?._id;
        if (peerId && activePeer !== peerId) return state;
        const scoped = activePeer
          ? incoming.filter(
              (item) =>
                item.senderId === activePeer || item.reciverId === activePeer,
            )
          : incoming;
        return {
          messages: mergeMessages(state.messages, scoped),
          pendingMessages: state.pendingMessages.filter(
            (pending) =>
              !scoped.some(
                (item) =>
                  !String(item._id).startsWith("pending:") &&
                  item.senderId === pending.senderId &&
                  item.clientMessageId &&
                  item.clientMessageId === pending.clientMessageId,
              ),
          ),
        };
      }),
    queueMessage: (message) =>
      set((state) => ({
        messages: mergeMessages(state.messages, [message]),
        pendingMessages: [...state.pendingMessages, message],
      })),
    failMessage: (clientMessageId, error) =>
      set((state) => ({
        messages: state.messages.map((item) =>
          item.clientMessageId === clientMessageId &&
          String(item._id).startsWith("pending:")
            ? { ...item, status: "failed", error }
            : item,
        ),
        pendingMessages: state.pendingMessages.map((item) =>
          item.clientMessageId === clientMessageId
            ? { ...item, status: "failed", error }
            : item,
        ),
      })),
    retryMessageState: (clientMessageId) =>
      set((state) => ({
        messages: state.messages.map((item) =>
          item.clientMessageId === clientMessageId
            ? { ...item, status: "sending", error: null }
            : item,
        ),
        pendingMessages: state.pendingMessages.map((item) =>
          item.clientMessageId === clientMessageId
            ? { ...item, status: "sending", error: null }
            : item,
        ),
      })),
    receiveMessage: (message) =>
      set((state) => {
        const peer =
          message.senderId === state.ownerId
            ? message.reciverId
            : message.senderId;
        const known =
          state.messages.some((item) => item._id === message._id) ||
          state.inbox.some((person) => person.lastMessage?._id === message._id);
        const inbox = state.inbox
          .map((person) =>
            person._id === peer
              ? {
                  ...person,
                  lastMessage:
                    person.lastMessage &&
                    compareMessages(person.lastMessage, message) > 0
                      ? person.lastMessage
                      : message,
                  unreadCount:
                    (person.unreadCount || 0) +
                    (!known && message.reciverId === state.ownerId ? 1 : 0),
                }
              : person,
          )
          .sort(inboxOrder);
        return {
          inbox,
          messages:
            state.selectedConversation?._id === peer
              ? mergeMessages(state.messages, [message])
              : state.messages,
          pendingMessages: state.pendingMessages.filter(
            (item) =>
              !(
                item.senderId === message.senderId &&
                item.clientMessageId === message.clientMessageId
              ),
          ),
        };
      }),
    applyReceipt: (receipt) =>
      set((state) => ({
        messages: state.messages.map((message) => {
          const matches =
            receipt.messageIds?.includes(message._id) ||
            (receipt.readerId === message.reciverId &&
              receipt.through &&
              compareMessages(message, receipt.through) <= 0);
          return matches
            ? {
                ...message,
                deliveredAt: message.deliveredAt || receipt.deliveredAt,
                readAt: message.readAt || receipt.readAt,
              }
            : message;
        }),
      })),
    clearUnread: (peer) =>
      set((state) => ({
        inbox: state.inbox.map((person) =>
          person._id === peer ? { ...person, unreadCount: 0 } : person,
        ),
      })),
  }));
};
let storage;
try {
  storage = typeof window !== "undefined" ? window.sessionStorage : undefined;
} catch {
  /* Optional storage. */
}
export default createConversationStore(storage);
