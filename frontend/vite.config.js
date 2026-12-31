import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (!env.VITE_FIREBASE_API_KEY?.trim()) {
    throw new Error(
      "Missing VITE_FIREBASE_API_KEY. Configure the Firebase browser key in frontend/.env.local or the deployment environment.",
    );
  }

  return {
    plugins: [react()],
    server: {
      port: 3000,
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
      },
      proxy: {
        "/api": {
          target: process.env.API_PROXY_TARGET || "http://127.0.0.1:5000",
        },
        "/socket.io": {
          target: process.env.API_PROXY_TARGET || "http://127.0.0.1:5000",
          ws: true,
        },
      },
    },
  };
});
