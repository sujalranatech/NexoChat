import { useAuthContext } from "../../context/AuthContext";
import useConversation from "../../zustand/useConversation";
import { extractTime } from "../../utils/extractTime";
import Avatar from "../Avatar";
import useSendMessage from "../../hooks/useSendMessage";
export default function Message({ message }) {
  const { authUser } = useAuthContext();
  const { selectedConversation } = useConversation();
  const { retryMessage } = useSendMessage();
  const own = message.senderId === authUser._id;
  const status =
    message.status === "failed"
      ? "Failed"
      : message.status === "sending"
        ? "Sending…"
        : message.readAt
          ? "Read"
          : message.deliveredAt
            ? "Delivered"
            : "Sent";
  return (
    <article
      className="message-line"
      data-own={own}
      data-message-id={message._id}
      data-status={status}
      aria-label={
        own ? "Your message" : "Message from " + selectedConversation?.fullName
      }
    >
      {!own && (
        <Avatar user={selectedConversation} className="mb-5 size-7 text-xs" />
      )}
      <div className="min-w-0">
        <div className="message-bubble">
          {message.image && (
            <a href={message.image} target="_blank" rel="noreferrer">
              <img
                className="mb-1 max-h-72 max-w-full rounded-xl"
                src={message.image}
                alt="Message attachment"
              />
            </a>
          )}
          {message.message && (
            <p className="whitespace-pre-wrap">{message.message}</p>
          )}
        </div>
        <div className="message-time">
          <time
            dateTime={message.createdAt}
            title={
              message.createdAt
                ? new Date(message.createdAt).toLocaleString()
                : undefined
            }
          >
            {extractTime(message.createdAt)}
          </time>
          {own && (
            <span className="ml-2" aria-label={"Message status: " + status}>
              {status}
            </span>
          )}
        </div>
        {own && message.status === "failed" && (
          <div className="mt-1 max-w-sm text-right">
            <p role="alert" className="text-xs subtle">
              {message.error}
            </p>
            <button
              className="text-button"
              aria-label="Retry message"
              onClick={() => retryMessage(message.clientMessageId)}
            >
              Retry
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
