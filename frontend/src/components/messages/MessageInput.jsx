import { useEffect, useRef, useState } from "react";
import { IoAdd, IoArrowUp, IoClose } from "react-icons/io5";
import useSendMessage from "../../hooks/useSendMessage";
import { useSocketContext } from "../../context/socketContext";
import useConversation from "../../zustand/useConversation";
export default function MessageInput() {
  const [message, setMessage] = useState("");
  const [image, setImage] = useState(null);
  const [fileError, setFileError] = useState("");
  const input = useRef(null);
  const { loading, sendMessage, error } = useSendMessage();
  const { socket, connected } = useSocketContext();
  const receiverId = useConversation(
    (state) => state.selectedConversation?._id,
  );
  const typingTimer = useRef(null);
  useEffect(
    () => () => {
      clearTimeout(typingTimer.current);
      socket?.emit("stopTyping", { receiverId });
    },
    [socket, receiverId],
  );
  const stopTyping = () => {
    clearTimeout(typingTimer.current);
    socket?.emit("stopTyping", { receiverId });
  };
  const clearImage = () => {
    setImage(null);
    if (input.current) input.current.value = "";
  };
  const selectImage = (e) => {
    const file = e.target.files[0];
    setFileError("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) {
      setFileError("Choose a PNG, JPEG, GIF, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFileError("Choose an image smaller than 3 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result);
    reader.onerror = () => setFileError("This image could not be read.");
    reader.readAsDataURL(file);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (loading || (!message.trim() && !image)) return;
    stopTyping();
    const success = await sendMessage({ text: message.trim(), image });
    if (success) {
      setMessage("");
      clearImage();
    }
  };
  return (
    <div className="composer">
      {(fileError || error) && (
        <p className="form-error mb-3" role="alert">
          {fileError || error}
        </p>
      )}
      {image && (
        <div className="relative mb-3 w-24">
          <img
            src={image}
            alt="Attachment preview"
            className="size-24 rounded-xl object-cover"
          />
          <button
            type="button"
            className="icon-button absolute -right-3 -top-3 shadow-sm"
            style={{ background: "var(--surface)" }}
            aria-label="Remove attachment"
            onClick={clearImage}
          >
            <IoClose size={18} />
          </button>
        </div>
      )}
      <form className="composer-row" onSubmit={submit}>
        <button
          type="button"
          className="icon-button"
          aria-label="Attach an image"
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          <IoAdd size={26} />
        </button>
        <input
          aria-label="Choose image attachment"
          type="file"
          hidden
          accept="image/png,image/jpeg,image/gif,image/webp"
          ref={input}
          onChange={selectImage}
        />
        <input
          aria-label="Message"
          className="composer-input"
          placeholder="Message…"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (e.target.value.trim() && connected) {
              socket?.emit("typing", { receiverId });
              clearTimeout(typingTimer.current);
              typingTimer.current = setTimeout(stopTyping, 1500);
            } else stopTyping();
          }}
          onBlur={stopTyping}
          maxLength={5000}
          onKeyDown={(e) => {
            if (e.key === "Escape") clearImage();
          }}
          disabled={loading}
        />
        <button
          type="submit"
          className="send-button"
          aria-label={loading ? "Sending message" : "Send message"}
          disabled={loading || (!message.trim() && !image)}
        >
          <IoArrowUp size={22} />
        </button>
      </form>
    </div>
  );
}
