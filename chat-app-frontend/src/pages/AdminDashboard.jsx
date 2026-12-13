
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearSession, readUser } from "../lib/api";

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

    return (
        <div className="min-h-screen bg-gray-100 p-6">
            <div className="max-w-6xl mx-auto">

                <div className="flex justify-between items-center flex-wrap gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-purple-700">
                            TalkHub Admin Dashboard
                        </h1>

                        <p className="mt-2 text-gray-600">
                            Welcome, {user?.name || "Admin"}
                        </p>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="bg-red-600 text-white px-5 py-2 rounded-lg"
                    >
                        Logout
                    </button>
                </div>

                <p className="mt-5 text-sm text-gray-600 bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                    Admin access: Conversations are available for read-only
                    review. Do not share private messages outside authorized
                    purposes.
                </p>

                {error && (
                    <p className="mt-4 text-red-600">{error}</p>
                )}

                <div className="grid md:grid-cols-3 gap-5 mt-6">

                    {/* Users */}
                    <div className="bg-white rounded-xl shadow p-4">
                        <h2 className="text-xl font-bold mb-4">
                            Registered Users
                        </h2>

                        {loading ? (
                            <p>Loading users...</p>
                        ) : users.length === 0 ? (
                            <p>No users found.</p>
                        ) : (
                            <div className="space-y-2">
                                {users.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => selectUser(item)}
                                        className={`w-full text-left p-3 rounded-lg border ${selectedUser?.id === item.id
                                                ? "bg-purple-100 border-purple-500"
                                                : "bg-gray-50 border-gray-200"
                                            }`}
                                    >
                                        <p className="font-semibold">
                                            {item.name}
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            {item.email}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Conversations */}
                    <div className="bg-white rounded-xl shadow p-4">
                        <h2 className="text-xl font-bold mb-4">
                            Conversations
                        </h2>

                        {!selectedUser ? (
                            <p className="text-gray-500">
                                Select a user first.
                            </p>
                        ) : conversations.length === 0 ? (
                            <p className="text-gray-500">
                                No conversations found.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {conversations.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => selectConversation(item)}
                                        className={`w-full text-left p-3 rounded-lg border ${selectedConversation?.id === item.id
                                                ? "bg-purple-100 border-purple-500"
                                                : "bg-gray-50 border-gray-200"
                                            }`}
                                    >
                                        {item.members?.map((member) => (
                                            <p key={member.id} className="text-sm">
                                                {member.name}
                                            </p>
                                        ))}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Messages */}
                    <div className="bg-white rounded-xl shadow p-4">
                        <h2 className="text-xl font-bold mb-4">
                            Messages
                        </h2>

                        {!selectedConversation ? (
                            <p className="text-gray-500">
                                Select a conversation first.
                            </p>
                        ) : messages.length === 0 ? (
                            <p className="text-gray-500">
                                No messages found.
                            </p>
                        ) : (
                            <div className="space-y-3 max-h-[600px] overflow-y-auto">
                                {messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className="bg-gray-50 rounded-lg p-3"
                                    >
                                        <p className="text-xs font-semibold text-purple-700">
                                            {message.sender?.name || "Unknown"}
                                        </p>

                                        {message.type === "audio" ? (
                                            <audio
                                                controls
                                                src={message.audioUrl}
                                                className="mt-2 w-full"
                                            />
                                        ) : (
                                            <p className="text-sm mt-1 break-words">
                                                {message.text}
                                            </p>
                                        )}

                                        <p className="text-xs text-gray-400 mt-2">
                                            {message.createdAt
                                                ? new Date(message.createdAt).toLocaleString()
                                                : ""}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}

export default AdminDashboard;
