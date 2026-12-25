import { useEffect, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import { authHeaders, readResponse } from "../utils/api";
import useConversation from "../zustand/useConversation";
export default function useGetConversations() {
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const { authUser } = useAuthContext();
  const { inbox, syncRevision } = useConversation();
  useEffect(() => {
    const controller = new AbortController();
    if (!authUser) {
      setLoading(false);
      return;
    }
    setLoading(inbox.length === 0);
    setError("");
    (async () => {
      try {
        const headers = await authHeaders(authUser);
        const data = await readResponse(
          await fetch("/api/users", { headers, signal: controller.signal }),
        );
        if (!controller.signal.aborted) {
          const store = useConversation.getState();
          store.setInbox(data);
          store.restoreConversation(authUser._id, data);
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
    // Inbox changes from socket events must not trigger another fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser, revision, syncRevision]);
  return {
    conversations: inbox,
    loading,
    error,
    reload: () => setRevision((value) => value + 1),
  };
}
