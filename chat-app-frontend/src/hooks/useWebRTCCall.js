import { useCallback, useEffect, useRef, useState } from "react";
const ringtone = new Audio("/ringtone.mp3");
ringtone.loop = true;

function playRingtone() {
  ringtone.currentTime = 0;
  ringtone.play().catch((err) => {
    console.log("Ringtone playback blocked:", err);
  });
}

function stopRingtone() {
  ringtone.pause();
  ringtone.currentTime = 0;
}
const ICE_SERVERS = [
  {
    urls: "stun:stun.relay.metered.ca:80",
  },
  {
    urls: "turn:standard.relay.metered.ca:80",
    username: "ca3e325d24fbf4ce8043b50d",
    credential: "UOnznD3Bli1+wgUC",
  },
  {
    urls: "turn:standard.relay.metered.ca:80?transport=tcp",
    username: "ca3e325d24fbf4ce8043b50d",
    credential: "UOnznD3Bli1+wgUC",
  },
  {
    urls: "turn:standard.relay.metered.ca:443",
    username: "ca3e325d24fbf4ce8043b50d",
    credential: "UOnznD3Bli1+wgUC",
  },
  {
    urls: "turns:standard.relay.metered.ca:443?transport=tcp",
    username: "ca3e325d24fbf4ce8043b50d",
    credential: "UOnznD3Bli1+wgUC",
  },
];

/**
 * Manages WebRTC peer connection lifecycle and Socket.IO call signaling.
 */
export function useWebRTCCall(socketRef, onError) {
  const [call, setCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  const callRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  useEffect(() => {
    callRef.current = call;
  }, [call]);

  useEffect(() => {
    if (call?.status === "ringing") {
      playRingtone();
    } else {
      stopRingtone();
    }

    return () => {
      stopRingtone();
    };
  }, [call?.status, call?.direction]);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    stopRingtone();
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setCall(null);
  }, []);

  const flushCandidates = useCallback(async (pc) => {
    while (pendingCandidatesRef.current.length > 0) {
      const candidate = pendingCandidatesRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates after state transitions.
      }
    }
  }, []);


  const createPeerConnection = useCallback(
    (callId, stream) => {
      const PeerConnection =
        window.RTCPeerConnection ||
        window.webkitRTCPeerConnection;

      if (!PeerConnection) {
        throw new Error(
          "WebRTC is unavailable in this browser."
        );
      }

      const pc = new PeerConnection({
        iceServers: ICE_SERVERS,
      });

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      const inbound = new MediaStream();
      setRemoteStream(inbound);

      pc.ontrack = (event) => {
        const track = event.track;
        console.log("TalkHub remote track received:", {
          kind: track?.kind,
          enabled: track?.enabled,
          muted: track?.muted,
          readyState: track?.readyState,
          streams: event.streams?.length || 0,
        });

        if (track) {
          track.onunmute = () => {
            console.log(`TalkHub remote ${track.kind} track is unmuted.`);
          };
          track.onmute = () => {
            console.log(`TalkHub remote ${track.kind} track is muted.`);
          };
        }

        const [firstStream] = event.streams || [];

        if (firstStream) {
          setRemoteStream(firstStream);
        } else if (track) {
          inbound.addTrack(track);
          setRemoteStream(new MediaStream(inbound.getTracks()));
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit("call:ice-candidate", {
            callId,
            candidate: event.candidate.toJSON(),
          });
        }
      };
      pc.oniceconnectionstatechange = () => {
        console.log("TalkHub ICE State:", pc.iceConnectionState);
      };

      pc.onicegatheringstatechange = () => {
        console.log("TalkHub ICE Gathering:", pc.iceGatheringState);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setCall((prev) =>
            prev ? { ...prev, status: "connected" } : prev
          );
        } else if (
          ["failed", "closed"].includes(pc.connectionState)
        ) {
          cleanup();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanup, socketRef]
  );



  const getMedia = useCallback(async (type) => {
    // Check secure context (HTTPS).
    if (!window.isSecureContext) {
      throw new Error(
        "TalkHub requires a secure HTTPS connection."
      );
    }


    // Check WebRTC support.
    const PeerConnection =
      window.RTCPeerConnection ||
      window.webkitRTCPeerConnection;

    if (typeof PeerConnection !== "function") {
      const details = {
        secureContext: window.isSecureContext,
        standardAPI: typeof window.RTCPeerConnection,
        webkitAPI: typeof window.webkitRTCPeerConnection,
        mediaDevices: typeof navigator.mediaDevices,
        userAgent: navigator.userAgent
      };

      console.error("TalkHub browser diagnostics:", details);

      throw new Error(
        "WebRTC diagnostic: " + JSON.stringify(details)
      );
    }


    // Check microphone and camera API.
    if (
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      throw new Error(
        "Microphone access is unavailable. Open TalkHub directly in Safari, check microphone permissions, and reload."
      );
    }

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: type === "video"
        });

      localStreamRef.current = stream;
      setLocalStream(stream);

      console.log("TalkHub local media tracks:",
        stream.getTracks().map((track) => ({
          kind: track.kind,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        }))
      );

      if (!stream.getAudioTracks().length) {
        throw new Error("Microphone track was not created. Check microphone permission and device settings.");
      }

      return stream;
    } catch (err) {
      console.error("TalkHub media error:", err);

      if (err.name === "NotAllowedError") {
        throw new Error(
          "Microphone or camera permission was denied. Allow access in iPhone Settings."
        );
      }

      if (err.name === "NotFoundError") {
        throw new Error(
          "No microphone or camera was found."
        );
      }

      if (err.name === "NotReadableError") {
        throw new Error(
          "Microphone or camera is being used by another application."
        );
      }

      throw new Error(
        `Could not access microphone or camera: ${err.message}`
      );
    }
  }, []);


  const startCall = useCallback(
    async ({ conversationId, peer, type }) => {
      if (!socketRef.current || !peer?.id || callRef.current) return;

      try {
        const stream = await getMedia(type);
        const callId =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        setCall({
          callId,
          conversationId,
          peer,
          type,
          direction: "outgoing",
          status: "ringing",
        });

        socketRef.current.emit(
          "call:invite",
          { callId, conversationId, toUserId: peer.id, type },
          (res) => {
            if (res?.error) {
              onError?.(res.error);
              cleanup();
            }
          }
        );

        // Keep stream reference ready until call:accepted arrives.
        localStreamRef.current = stream;
      } catch (err) {
        onError?.(err.message || "Could not access microphone/camera.");
        cleanup();
      }
    },
    [cleanup, getMedia, onError, socketRef]
  );

  const acceptCall = useCallback(async () => {
    const activeCall = callRef.current;
    if (!activeCall || !socketRef.current) return;

    try {
      const stream = await getMedia(activeCall.type);
      createPeerConnection(activeCall.callId, stream);
      setCall((prev) => (prev ? { ...prev, status: "connecting" } : prev));

      socketRef.current.emit(
        "call:accept",
        { callId: activeCall.callId },
        (res) => {
          if (res?.error) {
            onError?.(res.error);
            cleanup();
          }
        }
      );
    } catch (err) {
      onError?.(err.message || "Could not access microphone/camera.");
      socketRef.current.emit("call:reject", { callId: activeCall.callId });
      cleanup();
    }
  }, [cleanup, createPeerConnection, getMedia, onError, socketRef]);

  const rejectCall = useCallback(() => {
    const activeCall = callRef.current;
    if (activeCall && socketRef.current) {
      socketRef.current.emit("call:reject", { callId: activeCall.callId });
    }
    cleanup();
  }, [cleanup, socketRef]);

  const endCall = useCallback(() => {
    const activeCall = callRef.current;
    if (activeCall && socketRef.current) {
      socketRef.current.emit("call:end", { callId: activeCall.callId });
    }
    cleanup();
  }, [cleanup, socketRef]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const next = !muted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const next = !cameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCameraOff(next);
  }, [cameraOff]);

  const bindSocketListeners = useCallback(
    (socket) => {
      socket.on("call:incoming", ({ callId, conversationId, type, caller }) => {
        if (callRef.current) {
          socket.emit("call:reject", { callId });
          return;
        }
        setCall({
          callId,
          conversationId,
          peer: caller,
          type,
          direction: "incoming",
          status: "ringing",
        });
      });

      socket.on("call:accepted", async ({ callId }) => {
        const activeCall = callRef.current;
        if (!activeCall || activeCall.callId !== callId || !localStreamRef.current) {
          return;
        }
        try {
          setCall((prev) => (prev ? { ...prev, status: "connecting" } : prev));
          const pc = createPeerConnection(callId, localStreamRef.current);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("call:offer", { callId, description: offer });
        } catch (err) {
          onError?.(err.message || "Failed to start call.");
          endCall();
        }
      });

      socket.on("call:offer", async ({ callId, description }) => {
        const activeCall = callRef.current;
        const pc = pcRef.current;
        if (!activeCall || activeCall.callId !== callId || !pc) return;

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(description));
          await flushCandidates(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("call:answer", { callId, description: answer });
          setCall((prev) => (prev ? { ...prev, status: "connected" } : prev));
        } catch (err) {
          onError?.(err.message || "Failed to connect call.");
          endCall();
        }
      });

      socket.on("call:answer", async ({ callId, description }) => {
        const activeCall = callRef.current;
        const pc = pcRef.current;
        if (!activeCall || activeCall.callId !== callId || !pc) return;

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(description));
          await flushCandidates(pc);
          setCall((prev) => (prev ? { ...prev, status: "connected" } : prev));
        } catch (err) {
          onError?.(err.message || "Failed to complete call setup.");
          endCall();
        }
      });

      socket.on("call:ice-candidate", async ({ callId, candidate }) => {
        const activeCall = callRef.current;
        const pc = pcRef.current;

        if (!activeCall || activeCall.callId !== callId || !candidate) return;

        if (!pc || !pc.remoteDescription) {
          pendingCandidatesRef.current.push(candidate);
          return;
        }

        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error("ICE candidate error:", err);
        }
      });

      socket.on("call:rejected", ({ callId }) => {
        if (callRef.current?.callId === callId) {
          onError?.("Call was declined.");
          cleanup();
        }
      });

      socket.on("call:ended", ({ callId }) => {
        if (callRef.current?.callId === callId) {
          cleanup();
        }
      });
    },
    [cleanup, createPeerConnection, endCall, flushCandidates, onError]
  );

  useEffect(() => cleanup, [cleanup]);

  return {
    call,
    localStream,
    remoteStream,
    muted,
    cameraOff,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    bindSocketListeners,
  };
}
