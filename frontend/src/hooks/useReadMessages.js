import { useEffect, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import useConversation from "../zustand/useConversation";
import { authHeaders, readResponse } from "../utils/api";
export default function useReadMessages() {
  const { authUser } = useAuthContext();
  const { messages, selectedConversation, syncRevision } = useConversation();
  const [visible, setVisible] = useState(
    document.visibilityState === "visible",
  );
  const peer = selectedConversation?._id;
  const unread = messages.filter(
    (message) =>
      message.senderId === peer &&
      !message.readAt &&
      !String(message._id).startsWith("pending:"),
  );
  const through = unread[unread.length - 1]?._id;
  useEffect(() => {
    const change = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    if (!visible || !through || !peer || !authUser) return;
    const controller = new AbortController();
    (async () => {
      try {
        const headers = {
          ...(await authHeaders(authUser)),
          "Content-Type": "application/json",
        };
        const receipt = await readResponse(
          await fetch("/api/messages/" + peer + "/read", {
            method: "PUT",
            headers,
            body: JSON.stringify({ through }),
            signal: controller.signal,
          }),
        );
        if (!controller.signal.aborted) {
          useConversation.getState().applyReceipt(receipt);
          useConversation.getState().clearUnread(peer);
        }
      } catch {
        /* A reconnect refresh retries outstanding read receipts. */
      }
    })();
    return () => controller.abort();
  }, [visible, through, peer, authUser, syncRevision]);
}
