import { useState } from "react";
import {
  IoSearchOutline,
  IoSettingsOutline,
  IoLogOutOutline,
  IoChatbubblesOutline,
} from "react-icons/io5";
import { Link } from "react-router-dom";
import Conversation from "./Conversation";
import useGetConversations from "../../hooks/useGetConversations";
import { useAuthContext } from "../../context/AuthContext";
import useLogout from "../../hooks/useLogout";
import Avatar from "../Avatar";
import Logo from "../Logo";
export default function Sidebar() {
  const [search, setSearch] = useState("");
  const { conversations, loading, error, reload } = useGetConversations();
  const { authUser } = useAuthContext();
  const { logout, loading: signingOut } = useLogout();
  const filtered = conversations.filter((user) =>
    (user.fullName + " " + user.username)
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  return (
    <aside className="sidebar" aria-label="Conversations">
      <div className="sidebar-top">
        <div className="toolbar">
          <div className="flex items-center gap-2">
            <Logo className="size-6" />
            <span className="eyebrow">NexoChat</span>
          </div>
          <Link
            to="/settings"
            className="icon-button"
            aria-label="Open settings"
          >
            <IoSettingsOutline size={21} />
          </Link>
        </div>
        <h1 className="sidebar-title">Messages</h1>
        <label className="search-field">
          <IoSearchOutline size={18} />
          <input
            id="conversation-search"
            aria-label="Search conversations"
            placeholder="Search people"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="conversation-list" aria-busy={loading}>
        {loading && (
          <div aria-label="Loading conversations" className="space-y-3 p-2">
            {[1, 2, 3].map((item) => (
              <div key={item} className="loading-placeholder h-16" />
            ))}
          </div>
        )}
        {error && (
          <div className="p-3">
            <p role="alert" className="form-error">
              {error}
            </p>
            <button className="text-button" onClick={reload}>
              Try again
            </button>
          </div>
        )}
        {!loading &&
          !error &&
          filtered.map((user) => (
            <Conversation key={user._id} conversation={user} />
          ))}
        {!loading && !error && !filtered.length && (
          <div className="px-4 py-12 text-center">
            <IoChatbubblesOutline className="mx-auto mb-3 size-8 subtle" />
            <p className="text-sm font-medium">
              {search ? "No people found" : "Your conversations start here"}
            </p>
            <p className="mt-2 text-xs subtle">
              {search
                ? "Try a different name or username."
                : "Other members will appear here when they join."}
            </p>
            {search && (
              <button className="text-button" onClick={() => setSearch("")}>
                Clear search
              </button>
            )}
          </div>
        )}
      </div>
      <footer className="sidebar-footer">
        <Avatar user={authUser} className="size-10" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{authUser.fullName}</p>
          <Link to="/settings" className="text-xs subtle hover:underline">
            My profile
          </Link>
        </div>
        <button
          className="icon-button"
          aria-label="Sign out"
          disabled={signingOut}
          onClick={logout}
        >
          <IoLogOutOutline size={22} />
        </button>
      </footer>
    </aside>
  );
}
