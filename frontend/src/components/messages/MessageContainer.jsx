import { IoChatbubblesOutline, IoChevronBack } from "react-icons/io5";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/socketContext";
import Avatar from "../Avatar";
import Messages from "./Messages";
import MessageInput from "./MessageInput";
export default function MessageContainer() {
  const { selectedConversation, setSelectedConversation } = useConversation();
  const { onlineUsers, connected, typingUsers } = useSocketContext();
  return (
    <section className="conversation-pane" aria-label="Messages">
      {selectedConversation ? (
        <>
          <header className="chat-header">
            <button
              className="icon-button md:hidden"
              aria-label="Back to conversations"
              onClick={() => setSelectedConversation(null)}
            >
              <IoChevronBack size={24} />
            </button>
            <Avatar user={selectedConversation} className="size-10" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold">
                {selectedConversation.fullName}
              </h2>
              <p className="mt-1 text-xs subtle">
                {typingUsers[selectedConversation._id]
                  ? "Typing…"
                  : onlineUsers.includes(selectedConversation._id)
                    ? "Online"
                    : "Offline"}
              </p>
            </div>
            {!connected && (
              <span role="status" className="text-xs subtle">
                Reconnecting…
              </span>
            )}
          </header>
          <Messages key={"messages:" + selectedConversation._id} />
          <MessageInput key={"input:" + selectedConversation._id} />
        </>
      ) : (
        <div className="empty-state">
          <span className="empty-state-icon">
            <IoChatbubblesOutline />
          </span>
          <h2>A little closer, one message at a time.</h2>
          <p>Choose someone from your conversations and say hello.</p>
          <button
            className="text-button mt-4"
            onClick={() =>
              document.getElementById("conversation-search")?.focus()
            }
          >
            Find someone to chat with
          </button>
        </div>
      )}
    </section>
  );
}
