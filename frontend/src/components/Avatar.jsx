import {
  getDefaultProfilePicture,
  getProfilePicture,
} from "../utils/getProfilePicture";
import { cn } from "../utils/cn";
export default function Avatar({ user, className }) {
  const picture = getProfilePicture(user);
  const name = user?.fullName || user?.displayName || "User";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] || "")
    .join("");
  return (
    <span
      className={cn("profile-avatar", className)}
      role="img"
      aria-label={name + "'s avatar"}
    >
      <span aria-hidden="true">{initials}</span>
      <img
        key={picture}
        src={picture}
        alt=""
        referrerPolicy="no-referrer"
        onError={(event) => {
          const fallback = getDefaultProfilePicture(user?.gender);
          if (event.currentTarget.src !== fallback)
            event.currentTarget.src = fallback;
          else event.currentTarget.style.visibility = "hidden";
        }}
      />
    </span>
  );
}
