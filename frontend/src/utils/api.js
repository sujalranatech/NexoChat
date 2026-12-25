import { auth } from "../firebase/firebase.config";
export async function authHeaders(authUser) {
  if (!authUser?.uid) return {};
  if (!auth.currentUser)
    throw new Error("Your session has expired. Please sign in again.");
  return { Authorization: "Bearer " + (await auth.currentUser.getIdToken()) };
}
export async function readResponse(response) {
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}
