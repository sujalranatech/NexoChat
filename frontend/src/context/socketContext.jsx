import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuthContext } from "./AuthContext";
import { auth } from "../firebase/firebase.config";
import useConversation from "../zustand/useConversation";
const SocketContext = createContext();
export const useSocketContext = () => useContext(SocketContext);
export const SocketContextProvider = ({ children }) => {
  const { authUser } = useAuthContext();
  const [socket, setSocket] = useState(null),
    [onlineUsers, setOnlineUsers] = useState([]),
    [connected, setConnected] = useState(false),
    [typingUsers, setTypingUsers] = useState({});
  const id = authUser?._id,
    uid = authUser?.uid;
  useEffect(() => {
    if (!id) {
      setSocket(null);
      setConnected(false);
      setOnlineUsers([]);
      setTypingUsers({});
      return;
    }
    const client = io({
      transports: ["websocket"],
      auth: async (done) => {
        try {
          done(uid ? { token: await auth.currentUser.getIdToken() } : {});
        } catch {
          done({});
        }
      },
    });
    setSocket(client);
    const offline = () => client.disconnect();
    const online = () => client.connect();
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    const typingTimers = new Map();
    client.on("connect", () => {
      setConnected(true);
      useConversation.getState().requestSync();
      client.emit("messageReceived");
    });
    client.on("disconnect", () => {
      setConnected(false);
      setTypingUsers({});
      typingTimers.forEach(clearTimeout);
      typingTimers.clear();
    });
    client.on("connect_error", () => setConnected(false));
    client.on("getOnlineUsers", setOnlineUsers);
    client.on("newMessage", (message) => {
      useConversation.getState().receiveMessage(message);
      if (message.reciverId === id) client.emit("messageReceived");
    });
    client.on("messageReceipt", (receipt) =>
      useConversation.getState().applyReceipt(receipt),
    );
    client.on("messagesRead", (receipt) => {
      useConversation.getState().applyReceipt(receipt);
    });
    client.on("inboxChanged", () => useConversation.getState().requestSync());
    client.on("displayTyping", ({ typingId }) => {
      clearTimeout(typingTimers.get(typingId));
      setTypingUsers((current) => ({ ...current, [typingId]: true }));
      typingTimers.set(
        typingId,
        setTimeout(
          () =>
            setTypingUsers((current) => ({ ...current, [typingId]: false })),
          3500,
        ),
      );
    });
    client.on("hideTyping", ({ typingId }) => {
      clearTimeout(typingTimers.get(typingId));
      setTypingUsers((current) => ({ ...current, [typingId]: false }));
    });
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      client.disconnect();
      typingTimers.forEach(clearTimeout);
    };
  }, [id, uid]);
  return (
    <SocketContext.Provider
      value={{ socket, onlineUsers, connected, typingUsers }}
    >
      {children}
    </SocketContext.Provider>
  );
};
