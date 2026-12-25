import { useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import { readResponse } from "../utils/api";
export default function useSignup() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { setAuthUser } = useAuthContext();
  const signup = async (inputs) => {
    setLoading(true);
    setError("");
    try {
      if (inputs.password !== inputs.confirmPassword)
        throw new Error("Passwords do not match.");
      const data = await readResponse(
        await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...inputs,
            fullName: inputs.fullName.trim(),
            username: inputs.username.trim(),
          }),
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
  return { loading, error, signup };
}
