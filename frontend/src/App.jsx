import { Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import "./App.css";
const Login = lazy(() => import("./pages/login/Login"));
const Home = lazy(() => import("./pages/home/Home"));
const SignUp = lazy(() => import("./pages/signup/SignUp"));
const Settings = lazy(() => import("./pages/settings/settings"));
import { Toaster } from "react-hot-toast";
import { useAuthContext } from "./context/AuthContext";
export default function App() {
  const { authUser } = useAuthContext();
  return (
    <>
      <Suspense
        fallback={
          <div className="auth-page" role="status">
            Opening NexoChat…
          </div>
        }
      >
        <Routes>
          <Route
            path="/"
            element={authUser ? <Home /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/login"
            element={authUser ? <Navigate to="/" replace /> : <Login />}
          />
          <Route
            path="/signup"
            element={authUser ? <Navigate to="/" replace /> : <SignUp />}
          />
          <Route
            path="/settings"
            element={authUser ? <Settings /> : <Navigate to="/login" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "var(--surface)",
            color: "var(--ink)",
            border: "1px solid var(--line)",
            borderRadius: "14px",
          },
        }}
      />
    </>
  );
}
