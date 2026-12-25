import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
    },
    fullName: {
      type: String,
      required: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: function () {
        return !this.firebaseUid;
      },
      minlength: 6,
    },
    gender: {
      type: String,
      required: true,
      enum: ["male", "female", "unspecified"],
    },
    profilePic: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
    },
    //member since
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

export default User;
