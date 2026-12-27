import { Fragment, useLayoutEffect, useRef } from "react";
import useGetMessages from "../../hooks/useGetMessages";
import useReadMessages from "../../hooks/useReadMessages";
import { formatMessageDate } from "../../utils/extractTime";
import Message from "./Message";
export default function Messages() {
  const { messages, loading, error, reload, hasMore, loadOlder, loadingOlder } =
    useGetMessages();
  useReadMessages();
  const list = useRef(null),
    anchor = useRef(null),
    nearBottom = useRef(true),
    first = useRef(true);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    if (anchor.current) {
      // Receipts and reconnect syncs can render while the older page is loading.
      // Keep the anchor until that page arrives, then preserve the old first row.
      if (!loadingOlder && messages[0]?._id !== anchor.current.id) {
        const row = element.querySelector(
          '[data-message-id="' + anchor.current.id + '"]',
        );
        if (row)
          element.scrollTop += row.getBoundingClientRect().top - anchor.current.top;
        anchor.current = null;
      }
    } else if (messages.length && (first.current || nearBottom.current)) {
      element.scrollTop = element.scrollHeight;
      first.current = false;
    }
  }, [messages, loadingOlder, hasMore]);
  const older = async () => {
    const element = list.current;
    if (!element || loadingOlder) return;
    const row = element.querySelector("[data-message-id]");
    if (!row) return;
    anchor.current = { id: row.dataset.messageId, top: row.getBoundingClientRect().top };
    if (!(await loadOlder())) anchor.current = null;
  };
  return (
    <div
      ref={list}
      className="message-list"
      role="log"
      aria-label="Message history"
      aria-live="polite"
      aria-busy={loading}
      onScroll={(event) => {
        const element = event.currentTarget;
        nearBottom.current =
          element.scrollHeight - element.scrollTop - element.clientHeight < 100;
        if (element.scrollTop < 30 && hasMore && !loadingOlder && !loading)
          void older();
      }}
    >
      {hasMore && (
        <div className="mb-4 text-center">
          <button
            className="text-button"
            onClick={older}
            disabled={loadingOlder}
          >
            {loadingOlder ? "Loading older messages…" : "Load older messages"}
          </button>
        </div>
      )}
      {loading && !messages.length && (
        <div className="space-y-4" aria-label="Loading messages">
          <div className="loading-placeholder h-14 w-48" />
          <div className="loading-placeholder ml-auto h-14 w-40" />
        </div>
      )}
      {error && (
        <div>
          <p role="alert" className="form-error">
            {error}
          </p>
          <button onClick={reload} className="text-button">
            Try again
          </button>
        </div>
      )}
      {messages.length > 0 && (
        <div className="flex min-h-full flex-col justify-end">
          {messages.map((message, index) => {
            const dateLabel = formatMessageDate(message.createdAt);
            const prevDateLabel =
              index > 0
                ? formatMessageDate(messages[index - 1].createdAt)
                : "";
            const showDate = Boolean(dateLabel && dateLabel !== prevDateLabel);
            return (
              <Fragment
                key={
                  message.clientMessageId
                    ? message.senderId + ":" + message.clientMessageId
                    : message._id
                }
              >
                {showDate && (
                  <div
                    className="date-divider"
                    role="separator"
                    aria-label={dateLabel}
                  >
                    <span>{dateLabel}</span>
                  </div>
                )}
                <Message message={message} />
              </Fragment>
            );
          })}
        </div>
      )}
      {!loading && !error && !messages.length && (
        <div className="flex h-full items-center justify-center">
          <p className="text-center text-sm subtle">
            A fresh conversation. Send the first hello.
          </p>
        </div>
      )}
    </div>
  );
}
