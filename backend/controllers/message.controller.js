import mongoose from "mongoose";
import { randomUUID, createHash } from "node:crypto";
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import User from "../models/user.model.js";
import { io } from "../socket/socket.js";
import {
  encodeCursor,
  decodeCursor,
  cursorFilter,
  messagePair,
} from "../utils/messageCursor.js";
import { uploadImage, RequestError } from "../utils/uploadImage.js";
const publicMessage = (message) => {
  const data = message.toObject ? message.toObject() : { ...message };
  delete data.requestHash;
  delete data.imagePublicId;
  return data;
};
export const sendMessage = async (req, res) => {
  try {
    const { text = "", image } = req.body || {};
    const receiverId = req.params.id,
      senderId = req.user._id;
    const clientMessageId =
      req.body?.clientMessageId || req.get("Idempotency-Key") || randomUUID();
    if (!mongoose.isValidObjectId(receiverId))
      throw new RequestError(400, "Invalid recipient.");
    if (String(senderId) === receiverId)
      throw new RequestError(400, "Choose another person to message.");
    if (
      typeof text !== "string" ||
      text.length > 5000 ||
      (image != null && typeof image !== "string") ||
      typeof clientMessageId !== "string" ||
      !/^[A-Za-z0-9_-]{8,100}$/.test(clientMessageId)
    )
      throw new RequestError(400, "Invalid message.");
    if (!text.trim() && !image)
      throw new RequestError(400, "Write a message or attach an image.");
    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({ receiverId, text: text.trim(), image: image || "" }),
      )
      .digest("hex");
    const previous = await Message.findOne({
      senderId,
      clientMessageId,
    }).select("+requestHash");
    if (previous) {
      if (previous.requestHash !== requestHash)
        throw new RequestError(
          409,
          "This retry belongs to a different message.",
        );
      return res.status(200).json(publicMessage(previous));
    }
    if (!(await User.exists({ _id: receiverId })))
      throw new RequestError(404, "This person could not be found.");
    let uploaded;
    if (image)
      uploaded = await uploadImage(image, {
        public_id: "nexochat/messages/" + senderId + "/" + clientMessageId,
        overwrite: false,
      });
    let saved,
      isNew = false;
    for (let attempt = 0; attempt < 3 && !saved; attempt++)
      try {
        saved = await mongoose.connection.transaction(async (session) => {
          const [message] = await Message.create(
            [
              {
                senderId,
                reciverId: receiverId,
                clientMessageId,
                requestHash,
                message: text.trim(),
                image: uploaded?.secure_url || "",
                imagePublicId: uploaded?.public_id,
              },
            ],
            { session },
          );
          const directKey = [String(senderId), receiverId].sort().join(":");
          await Conversation.findOneAndUpdate(
            { directKey },
            {
              $setOnInsert: {
                participants: [senderId, receiverId],
                isGroupChat: false,
              },
              $set: {
                lastMessageId: message._id,
                lastMessageAt: message.createdAt,
              },
            },
            { session, upsert: true, new: true },
          );
          return message;
        });
        isNew = true;
      } catch (error) {
        if (error.code !== 11000) throw error;
        const winner = await Message.findOne({
          senderId,
          clientMessageId,
        }).select("+requestHash");
        if (winner) {
          if (winner.requestHash !== requestHash)
            throw new RequestError(
              409,
              "This retry belongs to a different message.",
            );
          saved = winner;
        } else if (attempt === 2) throw error;
      }
    const message = publicMessage(saved);
    if (isNew) {
      io.to(receiverId).emit("newMessage", message);
      io.to(String(senderId)).emit("newMessage", message);
    }
    res.status(isNew ? 201 : 200).json(message);
  } catch (error) {
    if (!error.status) console.error("Message send failed:", error.message);
    res
      .status(error.status || 500)
      .json({
        error: error.status
          ? error.message
          : "Your message could not be sent. Please retry.",
        retryable: !error.status || error.status >= 500,
      });
  }
};
export const getMessages = async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id))
      throw new RequestError(400, "Invalid conversation.");
    const limit = req.query.limit === undefined ? 30 : Number(req.query.limit);
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      (req.query.before && req.query.after)
    )
      throw new RequestError(400, "Invalid history request.");
    const direction = req.query.after ? "after" : "before";
    const raw = req.query.after || req.query.before;
    const filter = raw
      ? {
          $and: [
            messagePair(req.user._id, id),
            cursorFilter(decodeCursor(raw), direction),
          ],
        }
      : messagePair(req.user._id, id);
    const results = await Message.find(filter)
      .sort({
        createdAt: direction === "after" ? 1 : -1,
        _id: direction === "after" ? 1 : -1,
      })
      .limit(limit + 1)
      .lean();
    const hasMore = results.length > limit;
    let messages = results.slice(0, limit);
    const nextCursor = hasMore
      ? encodeCursor(messages[messages.length - 1])
      : null;
    if (direction !== "after") messages.reverse();
    res.set("Cache-Control", "no-store");
    res.json({ messages: messages.map(publicMessage), hasMore, nextCursor });
  } catch (error) {
    res
      .status(error.status || (/cursor/.test(error.message) ? 400 : 500))
      .json({
        error:
          error.status || /cursor/.test(error.message)
            ? error.message
            : "Messages could not be loaded.",
      });
  }
};
export const markRead = async (req, res) => {
  try {
    const id = req.params.id,
      through = req.body?.through;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(through))
      throw new RequestError(400, "Invalid read receipt.");
    const boundary = await Message.findOne({
      _id: through,
      senderId: id,
      reciverId: req.user._id,
    })
      .select("_id createdAt")
      .lean();
    if (!boundary)
      throw new RequestError(
        404,
        "That message does not belong to this conversation.",
      );
    const at = new Date();
    await Message.updateMany(
      {
        senderId: id,
        reciverId: req.user._id,
        readAt: null,
        $or: [
          { createdAt: { $lt: boundary.createdAt } },
          { createdAt: boundary.createdAt, _id: { $lte: boundary._id } },
        ],
      },
      [
        {
          $set: { readAt: at, deliveredAt: { $ifNull: ["$deliveredAt", at] } },
        },
      ],
    );
    const receipt = {
      readerId: String(req.user._id),
      through: boundary,
      readAt: at,
      deliveredAt: at,
    };
    io.to(id).emit("messagesRead", receipt);
    io.to(String(req.user._id)).emit("inboxChanged");
    res.json(receipt);
  } catch (error) {
    res
      .status(error.status || 500)
      .json({
        error: error.status
          ? error.message
          : "Read receipt could not be saved.",
      });
  }
};
