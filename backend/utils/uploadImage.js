import cloudinary from "../config/cloudinary.js";
export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const validateImage = (value) => {
  if (typeof value !== "string" || value.length > 7 * 1024 * 1024)
    throw new RequestError(
      400,
      "Choose a PNG, JPEG, GIF, or WebP image smaller than 3 MB.",
    );
  const match = value.match(
    /^data:image\/(png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match)
    throw new RequestError(400, "Choose a PNG, JPEG, GIF, or WebP image.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 3 * 1024 * 1024)
    throw new RequestError(400, "Choose an image smaller than 3 MB.");
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const gif = ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString());
  const webp =
    bytes.subarray(0, 4).toString() === "RIFF" &&
    bytes.subarray(8, 12).toString() === "WEBP";
  if (!(
    (png && match[1] === "png") ||
    (jpg && ["jpeg", "jpg"].includes(match[1])) ||
    (gif && match[1] === "gif") ||
    (webp && match[1] === "webp")
  ))
    throw new RequestError(400, "This file is not a supported image.");
  return bytes;
};
export async function uploadImage(value, options = {}) {
  validateImage(value);
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  )
    throw new RequestError(
      503,
      "Image uploads are not configured yet. You can still send text.",
    );
  return cloudinary.uploader.upload(value, {
    resource_type: "image",
    ...options,
  });
}
