import { useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import useConversation from "../zustand/useConversation";
import { authHeaders, readResponse } from "../utils/api";
export default function useSendMessage() {
  const { authUser } = useAuthContext();
  const [error, setError] = useState("");
  const transmit = async (draft) => {
    try {
      const headers = {
        ...(await authHeaders(authUser)),
        "Content-Type": "application/json",
      };
      const data = await readResponse(
        await fetch("/api/messages/send/" + draft.reciverId, {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...draft.payload,
            clientMessageId: draft.clientMessageId,
          }),
        }),
      );
      if (useConversation.getState().ownerId === draft.senderId)
        useConversation.getState().receiveMessage(data);
    } catch (e) {
      if (useConversation.getState().ownerId === draft.senderId)
        useConversation
          .getState()
          .failMessage(draft.clientMessageId, e.message);
    }
  };
  const sendMessage = (payload) => {
    setError("");
    const store = useConversation.getState(),
      receiver = store.selectedConversation?._id;
    if (!authUser || !receiver) {
      setError("Choose a conversation first.");
      return false;
    }
    const clientMessageId = crypto.randomUUID();
    const draft = {
      _id: "pending:" + clientMessageId,
      clientMessageId,
      senderId: authUser._id,
      reciverId: receiver,
      message: payload.text,
      image: payload.image || "",
      createdAt: new Date().toISOString(),
      status: "sending",
      payload,
    };
    store.queueMessage(draft);
    void transmit(draft);
    return true;
  };
  const retryMessage = (clientMessageId) => {
    const store = useConversation.getState(),
      draft = store.pendingMessages.find(
        (item) => item.clientMessageId === clientMessageId,
      );
    if (!draft || draft.status === "sending") return;
    store.retryMessageState(clientMessageId);
    void transmit(draft);
  };
  return { sendMessage, retryMessage, error, loading: false };
}
