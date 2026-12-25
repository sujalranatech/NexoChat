import assert from "node:assert/strict";
import { test } from "node:test";
import useConversation from "../src/zustand/useConversation.js";
import {
  getProfilePicture,
  MALE_PROFILE_PICTURE,
  FEMALE_PROFILE_PICTURE,
} from "../src/utils/getProfilePicture.js";
test("switching conversations clears the previous message history", () => {
  const store = useConversation.getState();
  store.setSelectedConversation({ _id: "first" });
  store.setMessages([{ _id: "first-message" }]);
  store.setSelectedConversation({ _id: "second" });
  assert.deepEqual(useConversation.getState().messages, []);
  assert.equal(useConversation.getState().selectedConversation._id, "second");
});
test("functional message updates retain concurrent arrivals", () => {
  const store = useConversation.getState();
  store.setMessages([]);
  store.setMessages((current) => [...current, { _id: "incoming" }]);
  store.setMessages((current) => [...current, { _id: "outgoing" }]);
  assert.deepEqual(
    useConversation.getState().messages.map((item) => item._id),
    ["incoming", "outgoing"],
  );
});
test("gender changes replace a stored default avatar", () => {
  assert.equal(
    getProfilePicture({ gender: "female", profilePic: MALE_PROFILE_PICTURE }),
    FEMALE_PROFILE_PICTURE,
  );
  assert.equal(
    getProfilePicture({ gender: "male", profilePic: FEMALE_PROFILE_PICTURE }),
    MALE_PROFILE_PICTURE,
  );
});
test("gender changes preserve custom and Google photos", () => {
  const photo = "https://example.com/photo.png";
  assert.equal(
    getProfilePicture({ gender: "female", profilePic: photo }),
    photo,
  );
  assert.equal(getProfilePicture({ gender: "male", photoURL: photo }), photo);
});
test("empty pictures resolve to the correct gender default", () => {
  assert.equal(
    getProfilePicture({ gender: "female", profilePic: "  " }),
    FEMALE_PROFILE_PICTURE,
  );
  assert.equal(
    getProfilePicture({ gender: "male", profilePic: "" }),
    MALE_PROFILE_PICTURE,
  );
});
