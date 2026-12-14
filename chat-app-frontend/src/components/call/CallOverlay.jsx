
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Clock,
  Volume2,
  X,
} from "lucide-react";

function formatDuration(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export default function CallOverlay({
  call,
  localStream,
  remoteStream,
  muted,
  cameraOff,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
}) {
  const [elapsed, setElapsed] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  // Call timer
  useEffect(() => {
    if (call?.status !== "connected") {
      setElapsed(0);
      return;
    }

    const timer = setInterval(() => {
      setElapsed((seconds) => seconds + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [call?.status]);

  // Local video stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Remote video and audio stream. Keep video muted so the same remote
  // audio is not played twice; the dedicated audio element handles sound.
  useEffect(() => {
    const video = remoteVideoRef.current;
    const audio = remoteAudioRef.current;

    if (video) {
      video.muted = true;
      video.srcObject = remoteStream || null;
      if (remoteStream) {
        video.play().catch((err) => {
          console.warn("TalkHub remote video playback blocked:", err);
        });
      }
    }

    if (!audio) return;

    audio.muted = false;
    audio.volume = 1;
    audio.srcObject = remoteStream || null;

    if (!remoteStream) {
      setAudioBlocked(false);
      return;
    }

    let cancelled = false;
    const tryPlayAudio = async () => {
      try {
        await audio.play();
        if (!cancelled) setAudioBlocked(false);
      } catch (err) {
        console.warn("TalkHub remote audio playback blocked:", err);
        if (!cancelled) setAudioBlocked(true);
      }
    };

    audio.addEventListener("loadedmetadata", tryPlayAudio);
    tryPlayAudio();

    return () => {
      cancelled = true;
      audio.removeEventListener("loadedmetadata", tryPlayAudio);
    };
  }, [remoteStream]);

  const enableRemoteAudio = async () => {
    const audio = remoteAudioRef.current;
    if (!audio) return;

    try {
      audio.muted = false;
      audio.volume = 1;
      await audio.play();
      setAudioBlocked(false);
    } catch (err) {
      console.error("TalkHub could not start remote audio:", err);
      setAudioBlocked(true);
    }
  };

  if (!call) return null;

  const isIncomingRinging =
    call.direction === "incoming" && call.status === "ringing";

  const isVideo = call.type === "video";
  const peerName = call.peer?.name || "Unknown";
  const initial = peerName[0]?.toUpperCase() || "?";

  const statusText =
    call.status === "connected"
      ? formatDuration(elapsed)
      : call.direction === "incoming"
        ? `Incoming ${isVideo ? "video" : "voice"} call`
        : call.status === "connecting"
          ? "Connecting..."
          : "Calling...";

  const avatar = (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-[4px] border-[#F5C49F] bg-[#FCE4D4] text-4xl font-bold text-[#202039] shadow-lg">
      {initial}

      {call.status === "connected" && (
        <span className="absolute bottom-1 right-0 h-5 w-5 rounded-full border-[3px] border-white bg-emerald-500" />
      )}
    </div>
  );

  const controlButton =
    "flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 active:scale-95";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202039]/15 p-4 backdrop-blur-[2px]">
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="w-full max-w-[390px] overflow-hidden rounded-[26px] border border-[#F2E2D7] bg-white shadow-[0_20px_60px_rgba(27,27,51,0.22)]">

        {/* VIDEO CALL */}
        {isVideo && !isIncomingRinging ? (
          <div className="relative aspect-video overflow-hidden bg-[#17172D]">
            <video
              ref={remoteVideoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />

            {!remoteStream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                {avatar}
                <p className="text-lg font-semibold">{peerName}</p>
                <p className="text-sm text-[#F5C49F]">{statusText}</p>
              </div>
            )}

            {localStream && (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute bottom-3 right-3 h-24 w-20 rounded-xl border-2 border-white object-cover shadow-lg sm:h-28 sm:w-24"
              />
            )}

            <div className="absolute left-3 top-3 rounded-full bg-[#17172D]/75 px-3 py-2 text-xs font-medium text-white backdrop-blur">
              {peerName} · {statusText}
            </div>

            <button
              type="button"
              onClick={onEnd}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white transition hover:bg-red-500"
              title="End call"
            >
              <X size={19} />
            </button>
          </div>
        ) : (
          /* AUDIO / INCOMING / OUTGOING */
          <div className="relative flex flex-col items-center bg-gradient-to-br from-[#202039] to-[#30334D] px-6 py-8 text-center text-white">

            {isIncomingRinging && (
              <div className="absolute left-5 top-5 flex items-center gap-2 text-sm font-semibold text-[#F8C49F]">
                <Phone size={16} />
                Incoming Call
              </div>
            )}

            {avatar}

            <h3 className="mt-4 text-2xl font-bold tracking-tight">
              {peerName}
            </h3>

            <div className="mt-2 flex items-center gap-2 text-sm text-[#F5C49F]">
              {call.status === "connected" ? (
                <Clock size={16} />
              ) : isVideo ? (
                <Video size={16} />
              ) : (
                <Phone size={16} />
              )}

              <span>{statusText}</span>
            </div>

            {!isIncomingRinging && (
              <p className="mt-2 text-xs text-white/50">
                {call.status === "connected"
                  ? "You're connected"
                  : "Waiting for response..."}
              </p>
            )}
          </div>
        )}

        {/* CALL CONTROLS */}
        <div className="flex flex-col items-center gap-4 bg-[#FFFDFA] px-5 py-5">
          {audioBlocked && !isIncomingRinging && (
            <button
              type="button"
              onClick={enableRemoteAudio}
              className="flex items-center gap-2 rounded-full bg-[#202039] px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#30334D]"
            >
              <Volume2 size={18} />
              Tap to enable call audio
            </button>
          )}

          <div className="flex items-center justify-center gap-5">
            {isIncomingRinging ? (
              <>
                {/* DECLINE */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={onReject}
                    className={`${controlButton} bg-[#F16D68] text-white shadow-lg shadow-red-200 hover:bg-[#DF5550]`}
                    title="Decline"
                  >
                    <PhoneOff size={23} />
                  </button>

                  <span className="text-xs font-semibold text-[#25253B]">
                    Decline
                  </span>
                </div>

                {/* ACCEPT */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={onAccept}
                    className={`${controlButton} bg-[#50B995] text-white shadow-lg shadow-green-200 hover:bg-[#389F7D]`}
                    title="Accept"
                  >
                    {isVideo ? <Video size={23} /> : <Phone size={23} />}
                  </button>

                  <span className="text-xs font-semibold text-[#25253B]">
                    Accept
                  </span>
                </div>
              </>
            ) : (
              <>
                {/* MUTE */}
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`${controlButton} ${muted
                    ? "bg-[#F6C18F] text-[#202039]"
                    : "bg-[#F1EFF0] text-[#25253B] hover:bg-[#E7E3E4]"
                    }`}
                  title={muted ? "Unmute" : "Mute"}
                >
                  {muted ? <MicOff size={23} /> : <Mic size={23} />}
                </button>

                {/* CAMERA */}
                {isVideo && (
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className={`${controlButton} ${cameraOff
                      ? "bg-[#F6C18F] text-[#202039]"
                      : "bg-[#F1EFF0] text-[#25253B] hover:bg-[#E7E3E4]"
                      }`}
                    title={cameraOff ? "Turn camera on" : "Turn camera off"}
                  >
                    {cameraOff ? (
                      <VideoOff size={23} />
                    ) : (
                      <Video size={23} />
                    )}
                  </button>
                )}

                {/* END CALL */}
                <button
                  type="button"
                  onClick={onEnd}
                  className={`${controlButton} bg-[#F16D68] text-white shadow-lg shadow-red-200 hover:bg-[#DF5550]`}
                  title="End call"
                >
                  <PhoneOff size={23} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
