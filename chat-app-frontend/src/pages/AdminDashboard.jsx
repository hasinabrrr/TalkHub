import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    api,
    clearSession,
    readUser,
} from "../lib/api";
import {
    Users,
    MessageSquare,
    MessagesSquare,
    LogOut,
    ShieldCheck,
    Search,
    ChevronRight,
    AudioLines,
    Trash2,
} from "lucide-react";

function AdminDashboard() {
    const navigate = useNavigate();
    const user = readUser();

    const [users, setUsers] = useState([]);
    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);

    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedConversation, setSelectedConversation] = useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [userSearch, setUserSearch] = useState("");
    const [deletingUserId, setDeletingUserId] = useState(null);

    function handleLogout() {
        clearSession();
        navigate("/", { replace: true });
    }

    useEffect(() => {
        async function loadUsers() {
            try {
                const data = await api("/api/admin/users");
                setUsers(data.users || []);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        loadUsers();
    }, []);

    async function selectUser(selected) {
        setSelectedUser(selected);
        setSelectedConversation(null);
        setMessages([]);
        setConversations([]);
        setError("");

        try {
            const data = await api(
                `/api/admin/users/${selected.id}/conversations`
            );
            setConversations(data.conversations || []);
        } catch (err) {
            setError(err.message);
        }
    }

    async function selectConversation(conversation) {
        setSelectedConversation(conversation);
        setMessages([]);
        setError("");

        try {
            const data = await api(
                `/api/admin/conversations/${conversation.id}/messages`
            );
            setMessages(data.messages || []);
        } catch (err) {
            setError(err.message);
        }
    }

    // Delete user and related data
    async function handleDeleteUser(selected) {
        const confirmed = window.confirm(
            `Are you sure you want to permanently delete ${selected.name} and all their conversations and messages?`
        );

        if (!confirmed) return;

        setDeletingUserId(selected.id);
        setError("");

        try {
            await api(`/api/admin/users/${selected.id}`, {
                method: "DELETE",
            });

            setUsers((currentUsers) =>
                currentUsers.filter((item) => item.id !== selected.id)
            );

            if (selectedUser?.id === selected.id) {
                setSelectedUser(null);
                setSelectedConversation(null);
                setConversations([]);
                setMessages([]);
            }
        } catch (err) {
            setError(err.message || "Failed to delete user.");
        } finally {
            setDeletingUserId(null);
        }
    }

    const filteredUsers = users.filter((item) =>
        `${item.name} ${item.email}`
            .toLowerCase()
            .includes(userSearch.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-[#f5f6fa] text-[#202039]">
            <header className="border-b border-[#e9e9f0] bg-white">
                <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-8">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#202039] text-[#ffb99f]">
                            <MessagesSquare size={23} />
                        </div>

                        <div>
                            <h1 className="text-xl font-bold tracking-tight">
                                TalkHub <span className="text-[#f19b7c]">Admin</span>
                            </h1>
                            <p className="text-xs text-gray-500">
                                Dashboard & management
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden text-right sm:block">
                            <p className="text-sm font-semibold">
                                {user?.name || "Admin"}
                            </p>
                            <p className="text-xs text-gray-500">
                                Administrator
                            </p>
                        </div>

                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-2 rounded-xl bg-[#202039] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#343454]"
                        >
                            <LogOut size={16} />
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-[1500px] px-5 py-7 md:px-8">
                <div className="mb-7">
                    <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
                        Dashboard Overview
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Monitor registered users and review conversations.
                    </p>
                </div>

                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[#f5d9cc] bg-[#fff5ef] p-4">
                    <ShieldCheck
                        size={21}
                        className="mt-0.5 shrink-0 text-[#d98262]"
                    />
                    <div>
                        <p className="text-sm font-semibold text-[#202039]">
                            Authorized admin access
                        </p>
                        <p className="mt-1 text-xs leading-5 text-gray-600">
                            Conversations are available for read-only review.
                            Do not share private messages outside authorized purposes.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

                    {/* Users */}
                    <section className="min-w-0 overflow-hidden rounded-2xl border border-[#e9e9f0] bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-[#eeeef3] px-5 py-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f0efff] text-[#5550a8]">
                                    <Users size={19} />
                                </div>
                                <div>
                                    <h3 className="font-bold">Registered Users</h3>
                                    <p className="text-xs text-gray-500">
                                        {users.length} users
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="border-b border-[#eeeef3] p-4">
                            <div className="flex items-center gap-2 rounded-xl border border-[#e9e9f0] bg-[#f9f9fc] px-3">
                                <Search size={16} className="text-gray-400" />
                                <input
                                    value={userSearch}
                                    onChange={(e) => setUserSearch(e.target.value)}
                                    placeholder="Search users..."
                                    className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        <div className="max-h-[620px] space-y-2 overflow-y-auto p-3">
                            {loading ? (
                                <p className="p-4 text-center text-sm text-gray-500">
                                    Loading users...
                                </p>
                            ) : filteredUsers.length === 0 ? (
                                <p className="p-4 text-center text-sm text-gray-500">
                                    No users found.
                                </p>
                            ) : (
                                filteredUsers.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-2"
                                    >
                                        <button
                                            onClick={() => selectUser(item)}
                                            className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${selectedUser?.id === item.id
                                                    ? "border-[#efb39b] bg-[#fff2eb]"
                                                    : "border-transparent bg-[#fafafd] hover:border-[#e9e9f0] hover:bg-[#f5f5fa]"
                                                }`}
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold">
                                                    {item.name}
                                                </p>
                                                <p className="mt-1 truncate text-xs text-gray-500">
                                                    {item.email}
                                                </p>
                                            </div>

                                            <ChevronRight
                                                size={17}
                                                className="shrink-0 text-gray-400"
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDeleteUser(item)}
                                            disabled={deletingUserId === item.id}
                                            title="Delete user"
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-500 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {deletingUserId === item.id ? (
                                                <span className="text-xs">...</span>
                                            ) : (
                                                <Trash2 size={17} />
                                            )}
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    {/* Conversations */}
                    <section className="min-w-0 overflow-hidden rounded-2xl border border-[#e9e9f0] bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-[#eeeef3] px-5 py-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1e9] text-[#d98262]">
                                <MessageSquare size={19} />
                            </div>
                            <div>
                                <h3 className="font-bold">Conversations</h3>
                                <p className="text-xs text-gray-500">
                                    {conversations.length} conversations
                                </p>
                            </div>
                        </div>

                        <div className="max-h-[620px] space-y-2 overflow-y-auto p-3">
                            {!selectedUser ? (
                                <div className="px-4 py-12 text-center">
                                    <Users className="mx-auto mb-3 text-gray-300" size={30} />
                                    <p className="text-sm font-medium text-gray-500">
                                        Select a user first
                                    </p>
                                    <p className="mt-1 text-xs text-gray-400">
                                        Their conversations will appear here.
                                    </p>
                                </div>
                            ) : conversations.length === 0 ? (
                                <p className="p-4 text-center text-sm text-gray-500">
                                    No conversations found.
                                </p>
                            ) : (
                                conversations.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => selectConversation(item)}
                                        className={`w-full rounded-xl border p-3 text-left transition ${selectedConversation?.id === item.id
                                                ? "border-[#efb39b] bg-[#fff2eb]"
                                                : "border-transparent bg-[#fafafd] hover:border-[#e9e9f0] hover:bg-[#f5f5fa]"
                                            }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                {item.members?.map((member) => (
                                                    <p
                                                        key={member.id}
                                                        className="truncate text-sm font-semibold"
                                                    >
                                                        {member.name}
                                                    </p>
                                                ))}
                                            </div>
                                            <ChevronRight
                                                size={17}
                                                className="shrink-0 text-gray-400"
                                            />
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </section>

                    {/* Messages */}
                    <section className="min-w-0 overflow-hidden rounded-2xl border border-[#e9e9f0] bg-white shadow-sm">
                        <div className="flex items-center gap-3 border-b border-[#eeeef3] px-5 py-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef4ff] text-[#4668a8]">
                                <MessagesSquare size={19} />
                            </div>
                            <div>
                                <h3 className="font-bold">Messages</h3>
                                <p className="text-xs text-gray-500">
                                    {messages.length} messages
                                </p>
                            </div>
                        </div>

                        <div className="max-h-[620px] space-y-3 overflow-y-auto p-4">
                            {!selectedConversation ? (
                                <div className="px-4 py-12 text-center">
                                    <MessageSquare className="mx-auto mb-3 text-gray-300" size={30} />
                                    <p className="text-sm font-medium text-gray-500">
                                        Select a conversation
                                    </p>
                                    <p className="mt-1 text-xs text-gray-400">
                                        Messages will appear here.
                                    </p>
                                </div>
                            ) : messages.length === 0 ? (
                                <p className="p-4 text-center text-sm text-gray-500">
                                    No messages found.
                                </p>
                            ) : (
                                messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className="rounded-xl border border-[#eeeef3] bg-[#fafafd] p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="truncate text-xs font-bold text-[#d98262]">
                                                {message.sender?.name || "Unknown"}
                                            </p>
                                            {message.type === "audio" && (
                                                <AudioLines size={15} className="shrink-0 text-gray-400" />
                                            )}
                                        </div>

                                        {message.type === "audio" ? (
                                            <audio
                                                controls
                                                src={message.audioUrl}
                                                className="mt-3 w-full"
                                            />
                                        ) : (
                                            <p className="mt-2 break-words text-sm leading-6 text-[#34344c]">
                                                {message.text}
                                            </p>
                                        )}

                                        <p className="mt-2 text-[11px] text-gray-400">
                                            {message.createdAt
                                                ? new Date(message.createdAt).toLocaleString()
                                                : ""}
                                        </p>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                </div>
            </main>
        </div>
    );
}

export default AdminDashboard;