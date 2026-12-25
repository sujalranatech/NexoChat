import jwt from "jsonwebtoken";
export const SESSION_SECONDS = 15 * 24 * 60 * 60;
export default function generateTokenandSetCookie(userId, res) {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: SESSION_SECONDS,
  });
  res.cookie("jwt", token, {
    maxAge: SESSION_SECONDS * 1000,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
}
