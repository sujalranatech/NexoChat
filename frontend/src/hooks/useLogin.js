import { useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import { readResponse } from "../utils/api";
export default function useLogin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { setAuthUser } = useAuthContext();
  const login = async (username, password) => {
    setLoading(true);
    setError("");
    try {
      const data = await readResponse(
        await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: username.trim(), password }),
        }),
      );
      localStorage.setItem("chat-user", JSON.stringify(data));
      setAuthUser(data);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setLoading(false);
    }
  };
  return { loading, error, login };
}
