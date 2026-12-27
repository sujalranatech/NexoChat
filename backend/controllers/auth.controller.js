import bcrypt from "bcryptjs";
import User from "../models/user.model.js";
import generateTokenandSetCookie from "../utils/generateTokens.js";
const profile = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  username: user.username,
  gender: user.gender,
  profilePic: user.profilePic,
  bio: user.bio,
});
export const signup = async (req, res) => {
  try {
    const { fullName, username, password, confirmPassword, gender } =
      req.body || {};
    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      fullName.length > 80 ||
      typeof username !== "string" ||
      !username.trim() ||
      username.length > 80 ||
      typeof password !== "string" ||
      password.length < 6 ||
      password.length > 128 ||
      !["male", "female"].includes(gender)
    )
      return res.status(400).json({
        error:
          "Enter your name, username, gender, and a password of at least 6 characters.",
      });
    if (password !== confirmPassword)
      return res.status(400).json({ error: "Passwords do not match." });
    if (await User.exists({ username: username.trim() }))
      return res.status(409).json({ error: "That username is already taken." });
    const user = await User.create({
      fullName: fullName.trim(),
      username: username.trim(),
      gender,
      password: await bcrypt.hash(password, 10),
      profilePic:
        gender === "female"
          ? "https://static.vecteezy.com/system/resources/previews/001/993/889/non_2x/beautiful-latin-woman-avatar-character-icon-free-vector.jpg"
          : "https://cdn-icons-png.flaticon.com/512/219/219988.png",
    });
    generateTokenandSetCookie(user._id, res);
    res.status(201).json(profile(user));
  } catch (e) {
    res.status(e.code === 11000 ? 409 : 500).json({
      error:
        e.code === 11000
          ? "That username is already taken."
          : "Your account could not be created. Please try again.",
    });
  }
};
export const login = async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string")
      return res
        .status(400)
        .json({ error: "Enter your username and password." });
    const user = await User.findOne({ username: username.trim() });
    if (
      !user ||
      !user.password ||
      !(await bcrypt.compare(password, user.password))
    )
      return res.status(400).json({ error: "Incorrect username or password." });
    generateTokenandSetCookie(user._id, res);
    res.status(200).json(profile(user));
  } catch {
    res.status(500).json({ error: "Sign-in failed. Please try again." });
  }
};
export const logout = (_req, res) => {
  res.clearCookie("jwt", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  res.json({ message: "Signed out." });
};
