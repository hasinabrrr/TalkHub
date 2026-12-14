const http = require("http");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { Server } = require("socket.io");
require("dotenv").config();

const app = express();
const server = http.createServer(app);


const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map((origin) => origin.trim());


const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));

// Audio upload directory
const audioDirectory = path.join(__dirname, "uploads", "audio");
fs.mkdirSync(audioDirectory, { recursive: true });

// Serve uploaded audio files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Allowed audio formats
const allowedAudioTypes = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
  "audio/3gpp",
  "audio/x-m4a",
]);

const audioExtensions = {
  "audio/webm": ".webm",
  "audio/ogg": ".ogg",
  "audio/mp4": ".mp4",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/aac": ".aac",
  "audio/3gpp": ".3gp",
  "audio/x-m4a": ".m4a",
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, audioDirectory);
  },
  filename: (_req, file, callback) => {
    const extension = audioExtensions[file.mimetype];
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const uploadAudio = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedAudioTypes.has(file.mimetype)) {
      return callback(new Error("Unsupported audio format"));
    }
    callback(null, true);
  },
});

// Database models
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    avatar: {
      type: String,
      enum: Array.from({ length: 10 }, (_, index) => `avatar-${index + 1}`),
      default: "avatar-1",
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
  },
  { timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    pairKey: { type: String, required: true, unique: true },
    lastMessage: { type: String, default: "" },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["text", "audio"],
      default: "text",
    },
    text: {
      type: String,
      default: "",
      trim: true,
      maxlength: 5000,
    },
    audioUrl: {
      type: String,
      default: "",
    },
    duration: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Conversation = mongoose.model("Conversation", conversationSchema);
const Message = mongoose.model("Message", messageSchema);

// Helpers
function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    avatar: user.avatar || "avatar-1",
    email: user.email,
    role: user.role || "user",
  };
}

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    { sub: String(user._id) },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function asyncRoute(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

async function verifyToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(payload.sub);

  if (!user) {
    throw new Error("Account no longer exists");
  }

  return user;
}

function messagePayload(message, conversationId) {
  return {
    id: String(message._id),
    conversationId: String(conversationId),
    type: message.type || "text",
    text: message.text || "",
    audioUrl: message.audioUrl || "",
    duration: message.duration || 0,
    senderId: String(message.sender._id || message.sender),
    senderName: message.sender.name || "",
    senderAvatar: message.sender.avatar || "avatar-1",
    createdAt: message.createdAt,
  };
}

const authenticate = asyncRoute(async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  try {
    req.user = await verifyToken(token);
    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired session",
    });
  }
});
const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({
      message: "Admin access required",
    });
  }

  next();
};
// Basic routes
app.get("/", (_req, res) => {
  res.json({
    message: "Welcome to TalkHub Backend!",
    status: "Server is running",
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected",
  });
});

// Authentication
app.post(
  "/api/auth/register",
  asyncRoute(async (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (
      !name ||
      !email ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      password.length < 6
    ) {
      return res.status(400).json({
        message:
          "Enter a name, valid email, and password of at least 6 characters",
      });
    }

    if (await User.exists({ email })) {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });

    return res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    });
  })
);

app.post(
  "/api/auth/login",
  asyncRoute(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        message: "Email or password is incorrect",
      });
    }

    return res.json({
      token: signToken(user),
      user: publicUser(user),
    });
  })
);

app.get("/api/auth/me", authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// Update the signed-in user's profile name and preset avatar
app.patch(
  "/api/profile",
  authenticate,
  asyncRoute(async (req, res) => {
    const name = String(req.body.name ?? req.user.name).trim();
    const avatar = String(req.body.avatar ?? req.user.avatar ?? "avatar-1");

    const allowedAvatars = new Set(
      Array.from({ length: 10 }, (_, index) => `avatar-${index + 1}`)
    );

    if (!name || name.length > 80) {
      return res.status(400).json({
        message: "Profile name must be between 1 and 80 characters",
      });
    }

    if (!allowedAvatars.has(avatar)) {
      return res.status(400).json({
        message: "Please choose a valid avatar",
      });
    }

    req.user.name = name;
    req.user.avatar = avatar;
    await req.user.save();

    return res.json({
      message: "Profile updated successfully",
      user: publicUser(req.user),
    });
  })
);

// User search
app.get(
  "/api/users",
  authenticate,
  asyncRoute(async (req, res) => {
    const search = String(req.query.search || "").trim();
    const filter = { _id: { $ne: req.user._id } };

    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const users = await User.find(filter)
      .select("name email avatar")
      .sort({ name: 1 })
      .limit(50);

    res.json({ users: users.map(publicUser) });
  })
);
// Admin: Get all registered users
app.get(
  "/api/admin/users",
  authenticate,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const users = await User.find({})
      .select("name email avatar role createdAt")
      .sort({ createdAt: -1 });

    res.json({
      users: users.map(publicUser),
    });
  })
);
// Admin: Delete a user and all related data
app.delete(
  "/api/admin/users/:userId",
  authenticate,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const targetUser = await User.findById(userId);

    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (targetUser.role === "admin") {
      return res.status(403).json({
        message: "Admin accounts cannot be deleted",
      });
    }

    const targetUserId = String(targetUser._id);

    const conversations = await Conversation.find({
      members: targetUser._id,
    }).select("_id");

    const conversationIds = conversations.map(
      (conversation) => conversation._id
    );

    const audioMessages = await Message.find({
      conversation: { $in: conversationIds },
      type: "audio",
    }).select("audioUrl");

    await Message.deleteMany({
      conversation: { $in: conversationIds },
    });

    await Conversation.deleteMany({
      _id: { $in: conversationIds },
    });

    await User.deleteOne({ _id: targetUser._id });

    for (const message of audioMessages) {
      if (message.audioUrl) {
        const filename = path.basename(message.audioUrl);
        const filePath = path.join(audioDirectory, filename);
        await fs.promises.unlink(filePath).catch(() => { });
      }
    }

    for (const [callId, call] of activeCalls.entries()) {
      if (
        call.callerId === targetUserId ||
        call.calleeId === targetUserId
      ) {
        const otherUserId =
          call.callerId === targetUserId
            ? call.calleeId
            : call.callerId;

        io.to(`user:${otherUserId}`).emit("call:ended", { callId });
        activeCalls.delete(callId);
      }
    }

    io.in(`user:${targetUserId}`).emit("account:deleted");
    io.in(`user:${targetUserId}`).disconnectSockets(true);

    return res.json({
      message: "User and related data deleted successfully",
      deletedUserId: targetUserId,
    });
  })
);
// Admin: Get conversations of a selected user
app.get(
  "/api/admin/users/:userId/conversations",
  authenticate,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const conversations = await Conversation.find({
      members: user._id,
    })
      .populate("members", "name email avatar")
      .sort({ lastMessageAt: -1 });

    res.json({
      conversations: conversations.map((conversation) => ({
        id: String(conversation._id),
        members: conversation.members.map(publicUser),
        lastMessage: conversation.lastMessage,
        updatedAt: conversation.lastMessageAt,
      })),
    });
  })
);
// Admin: Get messages of a selected conversation
app.get(
  "/api/admin/conversations/:conversationId/messages",
  authenticate,
  requireAdmin,
  asyncRoute(async (req, res) => {
    const conversation = await Conversation.findById(
      req.params.conversationId
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      conversation: conversation._id,
    })
      .populate("sender", "name email avatar")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    messages.reverse();

    res.json({
      messages: messages.map((message) => ({
        id: String(message._id),
        sender: publicUser(message.sender),
        type: message.type,
        text: message.text,
        audioUrl: message.audioUrl,
        duration: message.duration,
        createdAt: message.createdAt,
      })),
    });
  })
);
// Conversations
app.get(
  "/api/conversations",
  authenticate,
  asyncRoute(async (req, res) => {
    const conversations = await Conversation.find({
      members: req.user._id,
    })
      .populate("members", "name email avatar")
      .sort({ lastMessageAt: -1 });

    res.json({
      conversations: conversations.map((conversation) => {
        const partner = conversation.members.find(
          (member) => String(member._id) !== String(req.user._id)
        );

        return {
          id: String(conversation._id),
          user: publicUser(partner),
          lastMessage: conversation.lastMessage,
          updatedAt: conversation.lastMessageAt,
        };
      }),
    });
  })
);

app.post(
  "/api/conversations",
  authenticate,
  asyncRoute(async (req, res) => {
    const partner = await User.findById(req.body.userId);

    if (!partner || String(partner._id) === String(req.user._id)) {
      return res.status(400).json({
        message: "Choose a valid user",
      });
    }

    const members = [String(req.user._id), String(partner._id)].sort();
    const pairKey = members.join(":");

    const conversation = await Conversation.findOneAndUpdate(
      { pairKey },
      {
        $setOnInsert: {
          members,
          pairKey,
          lastMessageAt: new Date(),
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        setDefaultsOnInsert: true,
      }
    ).populate("members", "name email avatar");

    const other = conversation.members.find(
      (member) => String(member._id) !== String(req.user._id)
    );

    res.status(201).json({
      conversation: {
        id: String(conversation._id),
        user: publicUser(other),
        lastMessage: conversation.lastMessage,
        updatedAt: conversation.lastMessageAt,
      },
    });
  })
);

// Load messages (text and audio)
app.get(
  "/api/conversations/:id/messages",
  authenticate,
  asyncRoute(async (req, res) => {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      members: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      conversation: conversation._id,
    })
      .populate("sender", "name avatar")
      .sort({ createdAt: 1 })
      .limit(500);

    res.json({
      messages: messages.map((message) =>
        messagePayload(message, conversation._id)
      ),
    });
  })
);

// Send text message
app.post(
  "/api/conversations/:id/messages",
  authenticate,
  asyncRoute(async (req, res) => {
    const text = String(req.body.text || "").trim();

    if (!text || text.length > 5000) {
      return res.status(400).json({
        message: "Message must be between 1 and 5000 characters",
      });
    }

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      members: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      type: "text",
      text,
    });

    const payload = {
      id: String(message._id),
      conversationId: String(conversation._id),
      type: "text",
      text,
      audioUrl: "",
      duration: 0,
      senderId: String(req.user._id),
      senderName: req.user.name,
      senderAvatar: req.user.avatar || "avatar-1",
      createdAt: message.createdAt,
    };

    conversation.lastMessage = text;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    io.to(String(conversation._id)).emit("message:new", payload);

    for (const memberId of conversation.members) {
      io.to(`user:${memberId}`).emit("conversation:updated", {
        conversationId: String(conversation._id),
        lastMessage: text,
        updatedAt: message.createdAt,
      });
    }

    res.status(201).json({ message: payload });
  })
);

// Upload a voice message
app.post(
  "/api/conversations/:id/voice",
  authenticate,
  uploadAudio.single("audio"),
  asyncRoute(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select an audio recording",
      });
    }

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      members: req.user._id,
    });

    if (!conversation) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const duration = Number(req.body.duration || 0);

    if (!Number.isFinite(duration) || duration < 0 || duration > 300) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(400).json({
        message: "Invalid audio duration",
      });
    }

    const audioUrl = `/uploads/audio/${req.file.filename}`;

    try {
      const message = await Message.create({
        conversation: conversation._id,
        sender: req.user._id,
        type: "audio",
        text: "",
        audioUrl,
        duration,
      });

      const payload = {
        id: String(message._id),
        conversationId: String(conversation._id),
        type: "audio",
        text: "",
        audioUrl,
        duration,
        senderId: String(req.user._id),
        senderName: req.user.name,
        createdAt: message.createdAt,
      };

      conversation.lastMessage = "🎤 Voice message";
      conversation.lastMessageAt = message.createdAt;
      await conversation.save();

      io.to(String(conversation._id)).emit("message:new", payload);

      for (const memberId of conversation.members) {
        io.to(`user:${memberId}`).emit("conversation:updated", {
          conversationId: String(conversation._id),
          lastMessage: "🎤 Voice message",
          updatedAt: message.createdAt,
        });
      }

      res.status(201).json({ message: payload });
    } catch (error) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      throw error;
    }
  })
);

// Socket authentication
io.use(async (socket, next) => {
  try {
    socket.user = await verifyToken(socket.handshake.auth?.token);
    next();
  } catch {
    next(new Error("Authentication required"));
  }
});

const activeCalls = new Map();

io.on("connection", (socket) => {
  socket.join(`user:${socket.user._id}`);

  socket.on("conversation:join", async (conversationId, callback) => {
    try {
      const conversation = await Conversation.findOne({
        _id: conversationId,
        members: socket.user._id,
      });

      if (!conversation) {
        return callback?.({ error: "Conversation not found" });
      }

      socket.join(String(conversation._id));
      callback?.({ ok: true });
    } catch {
      callback?.({ error: "Invalid conversation" });
    }
  });

  socket.on("conversation:leave", (conversationId) => {
    socket.leave(String(conversationId));
  });

  socket.on("call:invite", async (data = {}, callback) => {
    try {
      const { callId, conversationId, toUserId, type } = data;

      if (
        typeof callId !== "string" ||
        callId.length > 100 ||
        !["audio", "video"].includes(type) ||
        !mongoose.isValidObjectId(conversationId) ||
        !mongoose.isValidObjectId(toUserId)
      ) {
        return callback?.({ error: "Invalid call details" });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        members: { $all: [socket.user._id, toUserId] },
      });

      if (!conversation || String(toUserId) === String(socket.user._id)) {
        return callback?.({ error: "Invalid call recipient" });
      }

      if (activeCalls.has(callId)) {
        return callback?.({ error: "Call already exists" });
      }

      const recipientBusy = [...activeCalls.values()].some(
        (call) =>
          call.calleeId === String(toUserId) ||
          call.callerId === String(toUserId)
      );

      if (recipientBusy) {
        return callback?.({ error: "User is busy" });
      }

      const call = {
        callId,
        conversationId: String(conversation._id),
        callerId: String(socket.user._id),
        calleeId: String(toUserId),
        type,
        status: "ringing",
      };

      activeCalls.set(callId, call);

      socket.to(`user:${toUserId}`).emit("call:incoming", {
        callId,
        conversationId: call.conversationId,
        type,
        caller: publicUser(socket.user),
      });

      callback?.({ ok: true });
    } catch {
      callback?.({ error: "Could not start call" });
    }
  });

  socket.on("call:accept", (data = {}, callback) => {
    const call = activeCalls.get(data.callId);

    if (
      !call ||
      call.calleeId !== String(socket.user._id) ||
      call.status !== "ringing"
    ) {
      return callback?.({ error: "Call is no longer available" });
    }

    call.status = "accepted";

    socket.to(`user:${call.callerId}`).emit("call:accepted", {
      callId: call.callId,
      type: call.type,
    });

    callback?.({ ok: true });
  });

  socket.on("call:reject", (data = {}, callback) => {
    const call = activeCalls.get(data.callId);

    if (!call || call.calleeId !== String(socket.user._id)) {
      return callback?.({ error: "Invalid call" });
    }

    socket.to(`user:${call.callerId}`).emit("call:rejected", {
      callId: call.callId,
    });

    activeCalls.delete(call.callId);
    callback?.({ ok: true });
  });

  socket.on("call:offer", (data = {}, callback) => {
    relayCallSignal(socket, data, "call:offer", "description", callback);
  });

  socket.on("call:answer", (data = {}, callback) => {
    relayCallSignal(socket, data, "call:answer", "description", callback);
  });

  socket.on("call:ice-candidate", (data = {}, callback) => {
    relayCallSignal(socket, data, "call:ice-candidate", "candidate", callback);
  });

  socket.on("call:end", (data = {}, callback) => {
    const call = activeCalls.get(data.callId);

    if (
      !call ||
      ![call.callerId, call.calleeId].includes(String(socket.user._id))
    ) {
      return callback?.({ error: "Invalid call" });
    }

    const otherUserId =
      call.callerId === String(socket.user._id)
        ? call.calleeId
        : call.callerId;

    socket.to(`user:${otherUserId}`).emit("call:ended", {
      callId: call.callId,
    });

    activeCalls.delete(call.callId);
    callback?.({ ok: true });
  });

  socket.on("disconnect", () => {
    const userId = String(socket.user._id);
    for (const [callId, call] of activeCalls.entries()) {
      if (call.callerId === userId || call.calleeId === userId) {
        const otherUserId = call.callerId === userId ? call.calleeId : call.callerId;
        socket.to(`user:${otherUserId}`).emit("call:ended", { callId });
        activeCalls.delete(callId);
      }
    }
  });
});

function relayCallSignal(socket, data, eventName, fieldName, callback) {
  const call = activeCalls.get(data.callId);

  if (
    !call ||
    call.status !== "accepted" ||
    ![call.callerId, call.calleeId].includes(String(socket.user._id)) ||
    !data[fieldName]
  ) {
    return callback?.({ error: "Invalid call signal" });
  }

  const otherUserId =
    call.callerId === String(socket.user._id)
      ? call.calleeId
      : call.callerId;

  socket.to(`user:${otherUserId}`).emit(eventName, {
    callId: call.callId,
    [fieldName]: data[fieldName],
  });

  callback?.({ ok: true });
}

// Error handling
app.use((error, _req, res, _next) => {
  if (error.code === 11000) {
    return res.status(409).json({
      message: "An account with this email already exists",
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      message: "Invalid identifier",
    });
  }

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "Audio file must be 10 MB or smaller",
      });
    }

    return res.status(400).json({
      message: "Audio upload failed",
    });
  }

  if (error.message === "Unsupported audio format") {
    return res.status(400).json({
      message: error.message,
    });
  }

  console.error(error);


  res.status(500).json({
    message: "Server error. Check the backend logs.",
  });
});

// admin
async function ensureAdminAccount() {
  const email = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();

  const password = String(process.env.ADMIN_PASSWORD || "");

  // Skip admin setup if credentials are not provided
  if (!email || !password) {
    console.log("Admin setup skipped. Running without admin account.");
    return;
  }

  const existingAdmin = await User.findOne({ email });

  if (existingAdmin) {
    if (existingAdmin.role !== "admin") {
      throw new Error(
        "ADMIN_EMAIL belongs to a normal user. Please use a different email."
      );
    }

    console.log("TalkHub Admin account already exists");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await User.create({
    name: "TalkHub Admin",
    email,
    passwordHash,
    role: "admin",
  });

  console.log("TalkHub Admin account created successfully");
}

// Start server
async function startServer() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from chat-app-backend/.env");
  }

  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from chat-app-backend/.env");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  await ensureAdminAccount();
  const port = Number(process.env.PORT || 5000);

  server.listen(port, () => {
    console.log(`TalkHub API and Socket.IO running on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Backend startup failed:", error.message);
  process.exit(1);
});