import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { auth } from "../firebase/firebase.config";
import { onAuthStateChanged } from "firebase/auth";
import toast from "react-hot-toast";
import useConversation from "../zustand/useConversation";

export const AuthContext = createContext();
export const useAuthContext = () => useContext(AuthContext);

export const AuthContextProvider = ({ children }) => {
  const [authUser, setAuthUserState] = useState(null);
  const setAuthUser = useCallback((user) => {
    useConversation.getState().setOwner(user?._id || null);
    setAuthUserState(user);
  }, []);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let revision = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const currentRevision = ++revision;
      try {
        let user = null;
        if (firebaseUser) {
          const token = await firebaseUser.getIdToken();
          const res = await fetch("/api/users/me", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const profile = await res.json();
          if (!res.ok)
            throw new Error(profile.error || "Unable to load your profile");
          user = { ...profile, uid: firebaseUser.uid };
        } else {
          const localUser = localStorage.getItem("chat-user");
          if (localUser) {
            const response = await fetch("/api/users/me");
            if (response.ok) {
              user = await response.json();
              localStorage.setItem("chat-user", JSON.stringify(user));
            } else if (response.status === 401 || response.status === 404) {
              localStorage.removeItem("chat-user");
            }
          }
        }
        if (active && currentRevision === revision) setAuthUser(user);
      } catch (error) {
        if (active && currentRevision === revision) {
          setAuthUser(null);
          toast.error(error.message);
        }
      } finally {
        if (active && currentRevision === revision) setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [setAuthUser]);

  return (
    <AuthContext.Provider value={{ authUser, setAuthUser, loading }}>
      {loading ? (
        <div className="auth-page" role="status">
          <p className="subtle">Opening NexoChat…</p>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};
