import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import { uploadImage } from "../utils/uploadImage.js";
export const getUsersForSidebar = async (req, res) => {
  try {
    const owner = req.user._id;
    const [people, summaries] = await Promise.all([
      User.find({ _id: { $ne: owner } })
        .select("-password")
        .lean(),
      Message.aggregate([
        { $match: { $or: [{ senderId: owner }, { reciverId: owner }] } },
        { $sort: { createdAt: -1, _id: -1 } },
        {
          $group: {
            _id: {
              $cond: [{ $eq: ["$senderId", owner] }, "$reciverId", "$senderId"],
            },
            lastMessage: {
              $first: {
                _id: "$_id",
                message: "$message",
                image: "$image",
                createdAt: "$createdAt",
                senderId: "$senderId",
              },
            },
            unreadCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$reciverId", owner] },
                      { $eq: [{ $ifNull: ["$readAt", null] }, null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);
    const byId = new Map(
      summaries.map((summary) => [String(summary._id), summary]),
    );
    const inbox = people.map((person) => ({
      ...person,
      lastMessage: byId.get(String(person._id))?.lastMessage || null,
      unreadCount: byId.get(String(person._id))?.unreadCount || 0,
    }));
    inbox.sort(
      (a, b) =>
        new Date(b.lastMessage?.createdAt || 0) -
          new Date(a.lastMessage?.createdAt || 0) ||
        a.fullName.localeCompare(b.fullName),
    );
    res.json(inbox);
  } catch {
    res
      .status(500)
      .json({ error: "People could not be loaded. Please try again." });
  }
};
export const updateUserProfile = async (req, res) => {
  try {
    const { fullName, username, bio, profilePic, gender } = req.body || {};
    if (
      gender !== undefined &&
      !["male", "female", "unspecified"].includes(gender)
    )
      return res.status(400).json({ error: "Choose a valid gender." });
    if (
      fullName !== undefined &&
      (typeof fullName !== "string" || !fullName.trim() || fullName.length > 80)
    )
      return res
        .status(400)
        .json({ error: "Enter a name of 1–80 characters." });
    if (
      username !== undefined &&
      (typeof username !== "string" ||
        !username.trim() ||
        username.length > 160)
    )
      return res.status(400).json({ error: "Enter a valid username." });
    if (bio !== undefined && (typeof bio !== "string" || bio.length > 300))
      return res
        .status(400)
        .json({ error: "Keep your bio within 300 characters." });
    if (profilePic !== undefined && typeof profilePic !== "string")
      return res.status(400).json({ error: "Choose a valid profile picture." });
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: "User not found." });
    let picture =
      profilePic !== undefined ? profilePic.trim() : user.profilePic;
    if (picture?.startsWith("data:image/")) {
      if (picture.length > 7 * 1024 * 1024)
        return res
          .status(400)
          .json({ error: "Choose an image smaller than 5 MB." });
      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET
      )
        return res.status(503).json({
          error:
            "Photo uploads are not configured yet. Use a default avatar for now.",
        });
      picture = (await uploadImage(picture)).secure_url;
    } else if (picture && !/^https?:\/\//.test(picture))
      return res.status(400).json({ error: "Choose a valid profile picture." });
    if (fullName !== undefined) user.fullName = fullName.trim();
    if (username !== undefined) user.username = username.trim();
    if (bio !== undefined) user.bio = bio;
    if (gender !== undefined) user.gender = gender;
    user.profilePic = picture;
    await user.save();
    res.json({
      _id: user._id,
      fullName: user.fullName,
      username: user.username,
      gender: user.gender,
      profilePic: user.profilePic,
      bio: user.bio,
    });
  } catch (e) {
    res.status(e.status || (e.code === 11000 ? 409 : 500)).json({
      error: e.status
        ? e.message
        : e.code === 11000
          ? "That username is already taken."
          : "Your profile could not be saved. Please try again.",
    });
  }
};
