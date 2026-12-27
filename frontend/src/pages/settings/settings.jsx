import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  IoChevronBack,
  IoMoonOutline,
  IoSunnyOutline,
  IoCameraOutline,
} from "react-icons/io5";
import { useAuthContext } from "../../context/AuthContext";
import useUpdateProfile from "../../hooks/useUpdateProfile";
import useTheme from "../../hooks/useTheme";
import { isDefaultProfilePicture } from "../../utils/getProfilePicture";
import Avatar from "../../components/Avatar";
import Logo from "../../components/Logo";
export default function Settings() {
  const { authUser } = useAuthContext();
  const { loading, updateProfile, error } = useUpdateProfile();
  const { theme, toggleTheme } = useTheme();
  const input = useRef(null);
  const [fileError, setFileError] = useState("");
  const [saved, setSaved] = useState(false);
  const [inputs, setInputs] = useState({
    fullName: authUser.fullName || "",
    username: authUser.username || "",
    bio: authUser.bio || "",
    gender: authUser.gender || "unspecified",
    profilePic: isDefaultProfilePicture(authUser.profilePic)
      ? ""
      : authUser.profilePic || "",
  });
  const change = (key, value) => {
    setSaved(false);
    setInputs((prev) => ({ ...prev, [key]: value }));
  };
  const chooseImage = (e) => {
    setFileError("");
    const file = e.target.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) {
      setFileError("Choose a PNG, JPEG, GIF, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFileError("Choose an image smaller than 3 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => change("profilePic", reader.result);
    reader.onerror = () => setFileError("This image could not be read.");
    reader.readAsDataURL(file);
  };
  return (
    <main className="settings-layout">
      <header className="settings-header">
        <Link to="/" className="text-button gap-1">
          <IoChevronBack size={20} />
          Messages
        </Link>
        <div className="flex items-center gap-2">
          <Logo className="size-6" />
          <span className="text-sm font-semibold">NexoChat</span>
        </div>
        <button
          className="icon-button"
          aria-label={
            theme === "dark"
              ? "Switch to light appearance"
              : "Switch to dark appearance"
          }
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <IoSunnyOutline size={21} />
          ) : (
            <IoMoonOutline size={21} />
          )}
        </button>
      </header>
      <div className="settings-content">
        <p className="eyebrow mb-2">Your space</p>
        <h1>Profile & appearance</h1>
        <p className="mt-3 text-sm subtle">
          A few details that make NexoChat feel like you.
        </p>
        <form
          className="settings-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaved(false);
            if (await updateProfile(inputs)) setSaved(true);
          }}
        >
          <div className="space-y-6">
            <section className="settings-card flex flex-col items-center text-center">
              <Avatar user={inputs} className="mb-4 size-28 text-3xl" />
              <h2 className="section-title">
                {inputs.fullName || "Your profile"}
              </h2>
              <p className="mt-1 max-w-full truncate text-xs subtle">
                @{inputs.username || "username"}
              </p>
              <button
                className="text-button mt-4 gap-2"
                type="button"
                onClick={() => input.current?.click()}
              >
                <IoCameraOutline size={18} />
                Change photo
              </button>
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/gif,image/webp"
                aria-label="Profile photo"
                ref={input}
                onChange={chooseImage}
              />
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  change("profilePic", "");
                  if (input.current) input.current.value = "";
                }}
              >
                Use default avatar
              </button>
              <p className="field-help">
                Your default avatar follows your selected gender.
              </p>
            </section>
            <section className="settings-card">
              <h2 className="section-title">Appearance</h2>
              <p className="field-help mb-3">Choose what feels comfortable.</p>
              <button
                className="secondary-button w-full"
                type="button"
                onClick={toggleTheme}
              >
                {theme === "dark" ? "Light appearance" : "Dark appearance"}
              </button>
            </section>
          </div>
          <section className="settings-card md:col-span-2">
            <h2 className="section-title mb-6">Personal details</h2>
            <div className="form-stack">
              <div>
                <label htmlFor="profile-name" className="field-label">
                  Full name
                </label>
                <input
                  id="profile-name"
                  className="text-field"
                  value={inputs.fullName}
                  onChange={(e) => change("fullName", e.target.value)}
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              </div>
              <div>
                <label htmlFor="profile-username" className="field-label">
                  Username
                </label>
                <input
                  id="profile-username"
                  className="text-field"
                  value={inputs.username}
                  onChange={(e) => change("username", e.target.value)}
                  required
                  maxLength={160}
                  autoComplete="username"
                />
              </div>
              <fieldset>
                <legend className="field-label">Gender</legend>
                <div className="segment">
                  {["male", "female"].map((gender) => (
                    <label key={gender}>
                      <input
                        type="radio"
                        name="profile-gender"
                        value={gender}
                        checked={inputs.gender === gender}
                        onChange={() => change("gender", gender)}
                      />
                      {gender === "male" ? "Male" : "Female"}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="profile-bio" className="field-label">
                  About you{" "}
                  <span className="font-normal subtle"> · optional</span>
                </label>
                <textarea
                  id="profile-bio"
                  className="text-field min-h-28 resize-y"
                  maxLength={300}
                  placeholder="A little about yourself…"
                  value={inputs.bio}
                  onChange={(e) => change("bio", e.target.value)}
                />
                <p className="field-help text-right tabular-nums">
                  {inputs.bio.length}/300
                </p>
              </div>
              {(error || fileError) && (
                <p className="form-error" role="alert">
                  {fileError || error}
                </p>
              )}
              <div
                className="flex flex-wrap items-center gap-4 border-t pt-5"
                style={{ borderColor: "var(--line)" }}
              >
                <button
                  type="submit"
                  className="primary-button"
                  disabled={loading}
                >
                  {loading ? "Saving…" : "Save changes"}
                </button>
                {saved && (
                  <p role="status" className="text-sm subtle">
                    Your changes are saved.
                  </p>
                )}
              </div>
            </div>
          </section>
        </form>
      </div>
    </main>
  );
}
