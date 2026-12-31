// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Public Firebase web configuration. The environment value is still visible in
// the compiled browser bundle; restrict it to the required Firebase APIs.
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "nexochat-49933.firebaseapp.com",
  projectId: "nexochat-49933",
  storageBucket: "nexochat-49933.firebasestorage.app",
  messagingSenderId: "282079946183",
  appId: "1:282079946183:web:2fd70dfdff3d19c5f8e5e2",
  measurementId: "G-JC9YW3MMKX",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider(); // Initialize provider
export const db = getFirestore(app);
export default app;
