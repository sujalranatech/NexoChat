export const MALE_PROFILE_PICTURE =
  "https://cdn-icons-png.flaticon.com/512/219/219988.png";
export const FEMALE_PROFILE_PICTURE =
  "https://static.vecteezy.com/system/resources/previews/001/993/889/non_2x/beautiful-latin-woman-avatar-character-icon-free-vector.jpg";

export const getDefaultProfilePicture = (gender) =>
  gender === "female" ? FEMALE_PROFILE_PICTURE : MALE_PROFILE_PICTURE;

export const isDefaultProfilePicture = (picture) =>
  [MALE_PROFILE_PICTURE, FEMALE_PROFILE_PICTURE].includes(picture?.trim());

export const getProfilePicture = (user) => {
  const picture = user?.profilePic?.trim() || user?.photoURL?.trim();
  return picture && !isDefaultProfilePicture(picture)
    ? picture
    : getDefaultProfilePicture(user?.gender);
};
