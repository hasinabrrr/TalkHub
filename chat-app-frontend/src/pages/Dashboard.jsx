import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import CallOverlay from "../components/call/CallOverlay";
import { useWebRTCCall } from "../hooks/useWebRTCCall";
import {
  ArrowLeft, CheckCheck, LogOut, MessageCircle, Plus, Search, Send,
  Users, MoreVertical, Paperclip, Smile, Phone, Video, Settings,
  Sparkles, MessageSquare, X, Pencil, Check,
} from "lucide-react";
import {
  api, API_URL, clearSession, readUser, TOKEN_KEY, USER_KEY,
} from "../lib/api";

const timeLabel = (value) =>
  value ? new Date(value).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit",
  }) : "";

const dateLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
};

// Ten built-in profile avatars. No image upload is required.
const PRESET_AVATARS = [
  { id: "avatar-1", emoji: "😊", label: "Smile" },
  { id: "avatar-2", emoji: "😎", label: "Cool" },
  { id: "avatar-3", emoji: "🤩", label: "Star" },
  { id: "avatar-4", emoji: "🐼", label: "Panda" },
  { id: "avatar-5", emoji: "🦊", label: "Fox" },
  { id: "avatar-6", emoji: "🐸", label: "Frog" },
  { id: "avatar-7", emoji: "🐱", label: "Cat" },
  { id: "avatar-8", emoji: "🐻", label: "Bear" },
  { id: "avatar-9", emoji: "🚀", label: "Rocket" },
  { id: "avatar-10", emoji: "🌻", label: "Sunflower" },
];

function Avatar({ name, avatar = "avatar-1", size = "normal" }) {
  const preset = PRESET_AVATARS.find((item) => item.id === avatar) || PRESET_AVATARS[0];

  return (
    <div
      className={`th-avatar th-preset-avatar ${avatar} ${size === "large" ? "th-avatar-lg" : ""}`}
      title={name || preset.label}
      aria-label={`${name || "User"} avatar`}
    >
      <span>{preset.emoji}</span>
    </div>
  );
}

export default function Dashboard() {
  const [user, setUser] = useState(() => readUser());
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messageThreads, setMessageThreads] = useState({});
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("chats");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileAvatar, setProfileAvatar] = useState(user?.avatar || "avatar-1");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  const socketRef = useRef(null);
  const activeIdRef = useRef(activeId);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const {
    call, localStream, remoteStream, muted, cameraOff,
    startCall, acceptCall, rejectCall, endCall,
    toggleMute, toggleCamera, bindSocketListeners,
  } = useWebRTCCall(socketRef, setError);

  const token = localStorage.getItem(TOKEN_KEY);
  const active = conversations.find((conversation) => conversation.id === activeId);
  const messages = messageThreads[activeId] || [];

  const refreshConversations = useCallback(async () => {
    const data = await api("/api/conversations");
    setConversations(data.conversations);
  }, []);

  useEffect(() => {
    api("/api/conversations")
      .then(({ conversations: items }) => setConversations(items))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const socket = io(API_URL, { auth: { token } });
    socketRef.current = socket;
    socket.on("connect_error", (e) => setError(`Live connection: ${e.message}`));

    socket.on("message:new", (incoming) => {
      if (incoming.conversationId !== activeIdRef.current) return;

      setMessageThreads((threads) => {
        const current = threads[incoming.conversationId] || [];
        if (current.some((message) => message.id === incoming.id)) return threads;

        return {
          ...threads,
          [incoming.conversationId]: [...current, incoming],
        };
      });
    });

    socket.on("conversation:updated", () => {
      refreshConversations().catch((e) => setError(e.message));
    });

    bindSocketListeners(socket);

    return () => {
      socketRef.current = null;
      socket.disconnect();
    };
  }, [bindSocketListeners, refreshConversations, token]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !activeId) return;

    socket.emit("conversation:join", activeId);

    return () => socket.emit("conversation:leave", activeId);
  }, [activeId]);

  useEffect(() => {
    if (!activeId) return;

    let cancelled = false;

    api(`/api/conversations/${activeId}/messages`)
      .then(({ messages: loaded }) => {
        if (!cancelled) {
          setMessageThreads((threads) => ({
            ...threads,
            [activeId]: loaded,
          }));
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });

    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const visibleConversations = useMemo(
    () =>
      conversations.filter((item) =>
        `${item.user?.name} ${item.user?.email}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [conversations, search]
  );

  async function loadContacts(value = search) {
    try {
      const result = await api(
        `/api/users?search=${encodeURIComponent(value)}`
      );

      setContacts(result.users);
    } catch (e) {
      setError(e.message);
    }
  }

  async function openConversation(contact) {
    setError("");

    try {
      const { conversation } = await api("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ userId: contact.id }),
      });

      await refreshConversations();
      setActiveId(conversation.id);
      setTab("chats");
      setMobileSidebar(false);
    } catch (e) {
      setError(e.message);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();

    const text = draft.trim();

    if (!text || !activeId || busy) return;

    setBusy(true);
    setError("");

    try {
      const { message } = await api(
        `/api/conversations/${activeId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ text }),
        }
      );

      setMessageThreads((threads) => {
        const current = threads[activeId] || [];

        if (current.some((item) => item.id === message.id)) return threads;

        return {
          ...threads,
          [activeId]: [...current, message],
        };
      });

      setDraft("");
      await refreshConversations();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function openProfile() {
    setProfileName(user?.name || "");
    setProfileAvatar(user?.avatar || "avatar-1");
    setProfileError("");
    setProfileSuccess("");
    setProfileOpen(true);
  }

  async function saveProfile(event) {
    event.preventDefault();

    if (profileBusy) return;

    setProfileBusy(true);
    setProfileError("");
    setProfileSuccess("");

    try {
      const result = await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: profileName.trim(),
          avatar: profileAvatar,
        }),
      });

      const updatedUser = result.user;

      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
      setUser(updatedUser);
      setProfileSuccess("Profile updated successfully!");

      await refreshConversations().catch(() => { });

      if (tab === "contacts") {
        await loadContacts(search);
      }

      window.setTimeout(() => setProfileOpen(false), 650);
    } catch (e) {
      setProfileError(e.message || "Could not update profile.");
    } finally {
      setProfileBusy(false);
    }
  }

  function logout() {
    clearSession();
    window.location.assign("/");
  }

  return (
    <div className="th-app">
      {/* Main navigation */}
      <aside className="th-navigation">
        <div className="th-brand-mark">
          <MessageCircle size={25} strokeWidth={2.5} />
        </div>

        <div className="th-nav-group">
          <button
            className={`th-nav-button ${tab === "chats" ? "active" : ""}`}
            onClick={() => {
              setTab("chats");
              setMobileSidebar(false);
            }}
            title="Messages"
          >
            <MessageSquare size={21} />
          </button>

          <button
            className={`th-nav-button ${tab === "contacts" ? "active" : ""}`}
            onClick={() => {
              setTab("contacts");
              loadContacts("");
              setMobileSidebar(false);
            }}
            title="Contacts"
          >
            <Users size={21} />
          </button>
        </div>

        <div className="th-nav-bottom">
          <button
            className="th-nav-button"
            title="Edit profile"
            onClick={openProfile}
          >
            <Settings size={21} />
          </button>

          <button
            className="th-profile-avatar-button"
            onClick={openProfile}
            title="Edit profile"
          >
            <Avatar name={user?.name} avatar={user?.avatar} />
          </button>

          <button
            className="th-nav-button th-logout"
            onClick={logout}
            title="Logout"
          >
            <LogOut size={20} />
          </button>
        </div>
      </aside>

      {/* Conversation sidebar */}
      <section
        className={`th-sidebar ${activeId ? "th-sidebar-mobile-hidden" : ""} ${mobileSidebar ? "th-sidebar-mobile-open" : ""
          }`}
      >
        <div className="th-sidebar-header">
          <div className="th-heading-row">
            <div>
              <div className="th-eyebrow">YOUR WORKSPACE</div>
              <h1>TalkHub<span>.</span></h1>
            </div>

            <button
              className="th-icon-button th-new-chat"
              onClick={() => {
                setTab("contacts");
                loadContacts("");
              }}
              title="New conversation"
            >
              <Plus size={21} />
            </button>
          </div>

          <p className="th-subtitle">Your conversations, together.</p>

          <div className="th-search">
            <Search size={18} />

            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);

                if (tab === "contacts") {
                  loadContacts(e.target.value);
                }
              }}
              placeholder={
                tab === "contacts"
                  ? "Find people..."
                  : "Search conversations..."
              }
            />

            {search && (
              <button onClick={() => setSearch("")} title="Clear search">
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="th-tabs">
          <button
            className={tab === "chats" ? "selected" : ""}
            onClick={() => setTab("chats")}
          >
            All chats
          </button>

          <button
            className={tab === "contacts" ? "selected" : ""}
            onClick={() => {
              setTab("contacts");
              loadContacts("");
            }}
          >
            Contacts
          </button>
        </div>

        {error && (
          <div className="th-error" role="alert">
            {error}
          </div>
        )}

        <div className="th-list-label">
          {tab === "chats" ? "RECENT CONVERSATIONS" : "PEOPLE"}
        </div>

        <div className="th-conversation-list">
          {tab === "chats" ? (
            visibleConversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => {
                  setActiveId(conversation.id);
                  setMobileSidebar(false);
                }}
                className={`th-conversation ${activeId === conversation.id ? "conversation-active" : ""
                  }`}
              >
                <div className="th-avatar-wrap">
                  <Avatar
                    name={conversation.user?.name}
                    avatar={conversation.user?.avatar}
                    size="large"
                  />
                  <span className="th-online-dot" />
                </div>

                <div className="th-conversation-content">
                  <div className="th-conversation-top">
                    <h3>{conversation.user?.name || "Unknown"}</h3>
                    <span>{dateLabel(conversation.updatedAt)}</span>
                  </div>

                  <p>{conversation.lastMessage || "Start chatting"}</p>
                </div>
              </button>
            ))
          ) : (
            contacts.map((contact) => (
              <button
                key={contact.id}
                onClick={() => openConversation(contact)}
                className="th-conversation"
              >
                <Avatar
                  name={contact.name}
                  avatar={contact.avatar}
                  size="large"
                />

                <div className="th-conversation-content">
                  <div className="th-conversation-top">
                    <h3>{contact.name}</h3>
                  </div>

                  <p>{contact.email}</p>
                </div>

                <Plus size={18} className="th-contact-add" />
              </button>
            ))
          )}

          {((tab === "chats" && visibleConversations.length === 0) ||
            (tab === "contacts" && contacts.length === 0)) && (
              <div className="th-empty-list">
                <MessageCircle size={28} />

                <p>
                  {tab === "chats"
                    ? "No conversations yet."
                    : "No other accounts found."}
                </p>

                <span>
                  {tab === "chats"
                    ? "Start a conversation with someone."
                    : "Register another account to try chatting."}
                </span>
              </div>
            )}
        </div>

        <div className="th-sidebar-profile">
          <button
            className="th-profile-avatar-button"
            onClick={openProfile}
            title="Edit profile"
          >
            <Avatar
              name={user?.name}
              avatar={user?.avatar}
              size="large"
            />
          </button>

          <div className="th-profile-info">
            <strong>{user?.name || "Account"}</strong>
            <span>{user?.email}</span>
          </div>

          <button onClick={openProfile} title="Edit profile">
            <Pencil size={17} />
          </button>

          <button onClick={logout} title="Logout">
            <LogOut size={19} />
          </button>
        </div>
      </section>

      {/* Chat workspace */}
      <main className={`th-chat-area ${activeId ? "th-chat-mobile-active" : ""}`}>
        {active ? (
          <>
            <header className="th-chat-header">
              <div className="th-chat-person">
                <button
                  className="th-back-button"
                  onClick={() => setActiveId(null)}
                  title="Back"
                >
                  <ArrowLeft size={21} />
                </button>

                <Avatar
                  name={active.user?.name}
                  avatar={active.user?.avatar}
                  size="large"
                />

                <div>
                  <h2>{active.user?.name}</h2>
                  <p>
                    <span className="th-status-dot" />
                    {active.user?.email}
                  </p>
                </div>
              </div>

              <div className="th-chat-actions">
                <button
                  className="th-icon-button"
                  title="Voice call"
                  onClick={() =>
                    startCall({
                      conversationId: active.id,
                      peer: active.user,
                      type: "audio",
                    })
                  }
                >
                  <Phone size={19} />
                </button>

                <button
                  className="th-icon-button"
                  title="Video call"
                  onClick={() =>
                    startCall({
                      conversationId: active.id,
                      peer: active.user,
                      type: "video",
                    })
                  }
                >
                  <Video size={20} />
                </button>

                <button className="th-icon-button" title="More options">
                  <MoreVertical size={20} />
                </button>
              </div>
            </header>

            <div className="th-messages">
              <div className="th-date-divider">
                <span>MESSAGES</span>
              </div>

              {messages.map((msg) => {
                const mine = msg.senderId === user?.id;

                return (
                  <div
                    key={msg.id}
                    className={`th-message-row ${mine ? "mine" : "theirs"}`}
                  >
                    {!mine && (
                      <Avatar
                        name={msg.senderName || active.user?.name}
                        avatar={msg.senderAvatar || active.user?.avatar}
                      />
                    )}

                    <div className="th-message-content">
                      <div className={`th-bubble ${mine ? "mine" : "theirs"}`}>
                        <p>{msg.text}</p>
                      </div>

                      <div className="th-message-meta">
                        <span>{timeLabel(msg.createdAt)}</span>
                        {mine && <CheckCheck size={14} />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {messages.length === 0 && (
                <div className="th-empty-chat">
                  <div className="th-empty-icon">
                    <Sparkles size={28} />
                  </div>

                  <h3>It's a fresh conversation!</h3>
                  <p>Say hello and start something great.</p>
                </div>
              )}
            </div>

            <div className="th-composer-area">
              <form className="th-composer" onSubmit={sendMessage}>
                <button
                  type="button"
                  className="th-composer-icon"
                  title="Emoji (coming soon)"
                >
                  <Smile size={21} />
                </button>

                <button
                  type="button"
                  className="th-composer-icon"
                  title="Attachments (coming soon)"
                >
                  <Paperclip size={20} />
                </button>

                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={5000}
                  placeholder={`Write a message to ${active.user?.name}...`}
                />

                <button
                  type="submit"
                  disabled={!draft.trim() || busy}
                  className="th-send-button"
                  title="Send message"
                >
                  <Send size={19} />
                </button>
              </form>

              <p className="th-composer-hint">
                Press Enter to send your message
              </p>
            </div>
          </>
        ) : (
          <div className="th-welcome">
            <div className="th-welcome-art">
              <div className="th-welcome-circle circle-one" />
              <div className="th-welcome-circle circle-two" />

              <div className="th-welcome-icon">
                <MessageCircle size={47} />
              </div>

              <div className="th-floating-icon">
                <Sparkles size={21} />
              </div>
            </div>

            <div className="th-welcome-text">
              <span>WELCOME TO TALKHUB</span>
              <h2>Good conversations<br />start here.</h2>

              <p>
                Hey {user?.name || "there"}! Select a conversation from your
                inbox or find someone new to connect with.
              </p>
            </div>

            <button
              className="th-start-button"
              onClick={() => {
                setTab("contacts");
                loadContacts("");
              }}
            >
              <Plus size={18} />
              Start a conversation
            </button>
          </div>
        )}
      </main>

      {/* Profile editor */}
      {profileOpen && (
        <div
          className="th-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !profileBusy
            ) {
              setProfileOpen(false);
            }
          }}
        >
          <section
            className="th-profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="th-profile-title"
          >
            <div className="th-modal-header">
              <div>
                <span className="th-modal-eyebrow">YOUR ACCOUNT</span>
                <h2 id="th-profile-title">Edit profile</h2>
                <p>Make your TalkHub profile yours.</p>
              </div>

              <button
                type="button"
                className="th-modal-close"
                onClick={() => setProfileOpen(false)}
                disabled={profileBusy}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveProfile}>
              <label
                className="th-profile-field-label"
                htmlFor="th-profile-name"
              >
                Profile name
              </label>

              <input
                id="th-profile-name"
                className="th-profile-name-input"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                maxLength={80}
                required
                placeholder="Enter your name"
              />

              <div className="th-avatar-picker-heading">
                <div>
                  <label className="th-profile-field-label">
                    Choose your avatar
                  </label>
                  <p>Select one of these 10 avatars.</p>
                </div>

                <Avatar
                  name={profileName}
                  avatar={profileAvatar}
                  size="large"
                />
              </div>

              <div className="th-avatar-grid">
                {PRESET_AVATARS.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={`th-avatar-choice ${profileAvatar === item.id ? "selected" : ""
                      }`}
                    onClick={() => setProfileAvatar(item.id)}
                    aria-label={`Choose ${item.label} avatar`}
                    aria-pressed={profileAvatar === item.id}
                    title={item.label}
                  >
                    <span className={`th-avatar th-preset-avatar ${item.id}`}>
                      <span>{item.emoji}</span>
                    </span>

                    {profileAvatar === item.id && (
                      <span className="th-avatar-check">
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {profileError && (
                <div className="th-profile-feedback error" role="alert">
                  {profileError}
                </div>
              )}

              {profileSuccess && (
                <div className="th-profile-feedback success" role="status">
                  {profileSuccess}
                </div>
              )}

              <div className="th-profile-modal-actions">
                <button
                  type="button"
                  className="th-profile-cancel"
                  onClick={() => setProfileOpen(false)}
                  disabled={profileBusy}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="th-profile-save"
                  disabled={profileBusy || !profileName.trim()}
                >
                  {profileBusy ? (
                    "Saving..."
                  ) : (
                    <>
                      <Check size={16} />
                      Save changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <CallOverlay
        call={call}
        localStream={localStream}
        remoteStream={remoteStream}
        muted={muted}
        cameraOff={cameraOff}
        onAccept={acceptCall}
        onReject={rejectCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
      />
    </div>
  );
}