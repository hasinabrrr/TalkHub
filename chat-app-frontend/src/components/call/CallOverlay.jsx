import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";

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
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (call?.status !== "connected") {
      setElapsed(0);
      return;
    }

    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [call?.status]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  if (!call) return null;

  const isIncomingRinging =
    call.direction === "incoming" && call.status === "ringing";
  const isVideo = call.type === "video";

  const statusText =
    call.status === "connected"
      ? formatDuration(elapsed)
      : call.direction === "incoming"
      ? `Incoming ${isVideo ? "video" : "voice"} call…`
      : call.status === "connecting"
      ? "Connecting…"
      : "Ringing…";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="w-full max-w-lg rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-800 overflow-hidden">
        {isVideo && !isIncomingRinging ? (
          <div className="relative aspect-video bg-slate-950 flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
            {!remoteStream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300">
                <div className="h-16 w-16 rounded-full bg-emerald-600/30 flex items-center justify-center text-2xl font-bold mb-2">
                  {call.peer?.name?.[0]?.toUpperCase() || "?"}
                </div>
                <p className="font-semibold">{call.peer?.name}</p>
                <p className="text-xs text-slate-400 mt-1">{statusText}</p>
              </div>
            )}

            {localStream && (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute bottom-3 right-3 h-28 w-20 sm:h-32 sm:w-24 rounded-xl object-cover border-2 border-slate-700 shadow-lg bg-slate-900"
              />
            )}

            <div className="absolute top-3 left-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-medium">
              {call.peer?.name} · {statusText}
            </div>
          </div>
        ) : (
          <div className="px-6 py-10 flex flex-col items-center text-center">
            <div className="h-20 w-20 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-3xl font-bold text-emerald-300 mb-4">
              {call.peer?.name?.[0]?.toUpperCase() || "?"}
            </div>
            <h3 className="text-xl font-semibold">{call.peer?.name || "Unknown"}</h3>
            <p className="text-sm text-slate-400 mt-1">{statusText}</p>
          </div>
        )}

        <div className="flex items-center justify-center gap-4 px-6 py-5 bg-slate-950/60 border-t border-slate-800">
          {isIncomingRinging ? (
            <>
              <button
                type="button"
                onClick={onReject}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white transition"
                title="Decline"
              >
                <PhoneOff size={20} />
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-600 text-white transition"
                title="Accept"
              >
                {isVideo ? <Video size={20} /> : <Phone size={20} />}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                  muted
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-800 hover:bg-slate-700 text-white"
                }`}
                title={muted ? "Unmute" : "Mute"}
              >
                {muted ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              {isVideo && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                    cameraOff
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 hover:bg-slate-700 text-white"
                  }`}
                  title={cameraOff ? "Turn camera on" : "Turn camera off"}
                >
                  {cameraOff ? <VideoOff size={18} /> : <Video size={18} />}
                </button>
              )}

              <button
                type="button"
                onClick={onEnd}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white transition"
                title="End call"
              >
                <PhoneOff size={20} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
