import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../firebase/firebase.config";
import { useAuthContext } from "../context/AuthContext";
import useConversation from "../zustand/useConversation";
import { readResponse } from "../utils/api";
import toast from "react-hot-toast";
export default function useLogout() {
  const [loading, setLoading] = useState(false);
  const { setAuthUser } = useAuthContext();
  const logout = async () => {
    setLoading(true);
    try {
      await readResponse(await fetch("/api/auth/logout", { method: "POST" }));
      localStorage.removeItem("chat-user");
      useConversation.getState().setSelectedConversation(null);
      await signOut(auth);
      setAuthUser(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };
  return { loading, logout };
}
