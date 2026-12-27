import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import useConversation from "../zustand/useConversation";
import { authHeaders, readResponse } from "../utils/api";
import { messageCursor } from "../utils/messageState";
export default function useGetMessages() {
  const { authUser } = useAuthContext();
  const { messages, selectedConversation, syncRevision } = useConversation();
  const id = selectedConversation?._id;
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [page, setPage] = useState({ hasMore: false, nextCursor: null }),
    [loadingOlder, setLoadingOlder] = useState(false);
  const initialized = useRef(false),
    olderRequest = useRef(null),
    olderBusy = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    if (!id || !authUser) {
      setLoading(false);
      return;
    }
    setLoading(!initialized.current);
    setError("");
    (async () => {
      try {
        const headers = await authHeaders(authUser);
        const fetchPage = async (query) =>
          readResponse(
            await fetch("/api/messages/" + id + query, {
              headers,
              signal: controller.signal,
            }),
          );
        const existing = useConversation
          .getState()
          .messages.filter((item) => !String(item._id).startsWith("pending:"));
        const newest = existing[existing.length - 1];
        if (newest) {
          let cursor = messageCursor(newest),
            more = true;
          while (more && !controller.signal.aborted) {
            const data = await fetchPage(
              "?after=" + encodeURIComponent(cursor),
            );
            if (
              !controller.signal.aborted &&
              useConversation.getState().selectedConversation?._id === id
            )
              useConversation.getState().mergeMessages(data.messages, id);
            more = data.hasMore;
            cursor = data.nextCursor;
          }
        }
        if (!newest || !initialized.current) {
          const data = await fetchPage("");
          if (
            !controller.signal.aborted &&
            useConversation.getState().selectedConversation?._id === id
          ) {
            useConversation.getState().mergeMessages(data.messages, id);
            if (!initialized.current)
              setPage({ hasMore: data.hasMore, nextCursor: data.nextCursor });
            initialized.current = true;
          }
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [id, authUser, syncRevision, revision]);
  useEffect(() => () => olderRequest.current?.abort(), []);
  const loadOlder = useCallback(async () => {
    if (olderBusy.current || !page.hasMore || !page.nextCursor) return false;
    olderBusy.current = true;
    setLoadingOlder(true);
    setError("");
    const controller = new AbortController();
    olderRequest.current = controller;
    try {
      const headers = await authHeaders(authUser);
      const data = await readResponse(
        await fetch(
          "/api/messages/" +
            id +
            "?before=" +
            encodeURIComponent(page.nextCursor),
          { headers, signal: controller.signal },
        ),
      );
      if (
        !controller.signal.aborted &&
        useConversation.getState().selectedConversation?._id === id
      ) {
        useConversation.getState().mergeMessages(data.messages, id);
        setPage({ hasMore: data.hasMore, nextCursor: data.nextCursor });
        return true;
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      olderBusy.current = false;
      if (!controller.signal.aborted) setLoadingOlder(false);
    }
    return false;
  }, [page, authUser, id]);
  return {
    messages,
    loading,
    error,
    reload: () => setRevision((value) => value + 1),
    hasMore: page.hasMore,
    loadOlder,
    loadingOlder,
  };
}
