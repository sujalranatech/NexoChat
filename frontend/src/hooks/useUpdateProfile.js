import { useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import { authHeaders, readResponse } from "../utils/api";
export default function useUpdateProfile() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { authUser, setAuthUser } = useAuthContext();
  const updateProfile = async (inputs) => {
    setLoading(true);
    setError("");
    try {
      const headers = {
        ...(await authHeaders(authUser)),
        "Content-Type": "application/json",
      };
      const data = await readResponse(
        await fetch("/api/users/update", {
          method: "PUT",
          headers,
          body: JSON.stringify(inputs),
        }),
      );
      if (!authUser?.uid)
        localStorage.setItem("chat-user", JSON.stringify(data));
      setAuthUser(authUser?.uid ? { ...data, uid: authUser.uid } : data);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setLoading(false);
    }
  };
  return { loading, error, updateProfile };
}
