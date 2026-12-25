import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/socketContext";
import Avatar from "../Avatar";
export default function Conversation({ conversation }) {
  const { selectedConversation, setSelectedConversation, ownerId } =
    useConversation();
  const { onlineUsers, typingUsers } = useSocketContext();
  const online = onlineUsers.includes(conversation._id),
    last = conversation.lastMessage;
  const timestamp = last
    ? new Intl.DateTimeFormat(
        undefined,
        new Date(last.createdAt).toDateString() === new Date().toDateString()
          ? { hour: "numeric", minute: "2-digit" }
          : { month: "short", day: "numeric" },
      ).format(new Date(last.createdAt))
    : "";
  const preview = typingUsers[conversation._id]
    ? "Typing…"
    : last
      ? (last.senderId === ownerId ? "You: " : "") + (last.message || "Photo")
      : "Start a conversation";
  return (
    <button
      className="conversation-row"
      data-testid={"conversation-" + conversation._id}
      aria-pressed={selectedConversation?._id === conversation._id}
      onClick={() => setSelectedConversation(conversation)}
    >
      <span className="relative">
        <Avatar user={conversation} />
        {online && <span className="online-dot" aria-label="Online" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold">
            {conversation.fullName}
          </span>
          {timestamp && (
            <time
              dateTime={last.createdAt}
              className="shrink-0 text-xs tabular-nums subtle"
            >
              {timestamp}
            </time>
          )}
        </span>
        <span className="mt-1 flex items-center justify-between gap-2">
          <span className="truncate text-xs subtle">{preview}</span>
          {conversation.unreadCount > 0 && (
            <span
              className="unread-badge"
              aria-label={conversation.unreadCount + " unread messages"}
            >
              {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
