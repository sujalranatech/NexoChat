import { useState } from "react";
import { Link } from "react-router-dom";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "../../firebase/firebase.config";
import useLogin from "../../hooks/useLogin";
import Logo from "../../components/Logo";
const popupUnavailableMessage =
  "Google sign-in can't open in this browser tab. Refresh the page or try a private window with extensions turned off.";
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const { loading, login, error } = useLogin();
  const submit = async (e) => {
    e.preventDefault();
    setGoogleError("");
    await login(username, password);
  };
  const google = async () => {
    setGoogleLoading(true);
    setGoogleError("");
    try {
      if (typeof window.open !== "function") {
        setGoogleError(popupUnavailableMessage);
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      setGoogleError(
        e.message?.includes("window.open")
          ? popupUnavailableMessage
          : e.code === "auth/popup-closed-by-user"
            ? "Sign-in was cancelled. You can try again."
            : e.code === "auth/popup-blocked"
              ? "Your browser blocked the Google sign-in popup. Allow popups for this site, then try again."
              : "Google sign-in failed. " + e.message,
      );
    } finally {
      setGoogleLoading(false);
    }
  };
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Logo className="mb-6 size-14" />
        <p className="eyebrow mb-2">NexoChat</p>
        <h1>Welcome back.</h1>
        <p className="auth-description">
          Good conversations are waiting for you.
        </p>
        <form className="form-stack" onSubmit={submit}>
          <div>
            <label htmlFor="login-username" className="field-label">
              Username
            </label>
            <input
              id="login-username"
              className="text-field"
              autoComplete="username"
              placeholder="Your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="field-label">
              Password
            </label>
            <input
              id="login-password"
              className="text-field"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {(error || googleError) && (
            <p role="alert" className="form-error">
              {googleError || error}
            </p>
          )}
          <button
            className="primary-button"
            disabled={loading || googleLoading}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="form-divider">or</div>
        <button
          className="secondary-button w-full"
          onClick={google}
          disabled={loading || googleLoading}
        >
          <img
            className="size-4"
            alt=""
            src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          />
          {googleLoading ? "Connecting…" : "Continue with Google"}
        </button>
        <p className="mt-7 text-center text-sm subtle">
          New here?{" "}
          <Link className="text-button" to="/signup">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
