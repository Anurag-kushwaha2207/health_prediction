import { useState, useRef, useEffect, useCallback } from "react";
import { Pill, X, Check, Volume2, VolumeX } from "lucide-react";
import { formatTime } from "../utils/time-utils";

interface AlarmScreenProps {
    medicines: { name: string; dosage: string; time: string }[];
    onTaken: () => void;
    onNotTaken: () => void;
}

export function AlarmScreen({ medicines, onTaken, onNotTaken }: AlarmScreenProps) {
    const audioCtxRef = useRef<AudioContext | null>(null);
    const [soundOn, setSoundOn] = useState(true);
    const [swipeState, setSwipeState] = useState<"idle" | "accept" | "decline">("idle");
    const [dragX, setDragX] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Refs to avoid stale closures in window-level event handlers
    const isDraggingRef = useRef(false);
    const dragXRef = useRef(0);
    const startXRef = useRef(0);

    // Rich multi-tone alarm ringtone using Web Audio API
    const playAlarm = useCallback(() => {
        if (!soundOn) return;
        try {
            const ctx = audioCtxRef.current;
            if (!ctx) return;
            const t = ctx.currentTime;

            // Helper to play a note
            const playNote = (freq: number, start: number, duration: number, vol = 0.25) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, t + start);
                gain.gain.setValueAtTime(0, t + start);
                gain.gain.linearRampToValueAtTime(vol, t + start + 0.03);
                gain.gain.setValueAtTime(vol, t + start + duration - 0.04);
                gain.gain.linearRampToValueAtTime(0, t + start + duration);
                osc.start(t + start);
                osc.stop(t + start + duration);
            };

            // Nokia-style medical melody
            const melody = [
                { f: 659, s: 0.0, d: 0.13 },
                { f: 659, s: 0.15, d: 0.13 },
                { f: 0,   s: 0.28, d: 0.06 },
                { f: 659, s: 0.34, d: 0.13 },
                { f: 0,   s: 0.47, d: 0.06 },
                { f: 523, s: 0.53, d: 0.13 },
                { f: 659, s: 0.68, d: 0.13 },
                { f: 784, s: 0.83, d: 0.25 },
                { f: 0,   s: 1.10, d: 0.08 },
                { f: 392, s: 1.18, d: 0.25 },
            ];
            melody.forEach(n => { if (n.f > 0) playNote(n.f, n.s, n.d); });
        } catch (e) {
            console.error("Audio error", e);
        }
    }, [soundOn]);

    // Init AudioContext and loop ringtone
    useEffect(() => {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioCtxRef.current = ctx;

        // Resume context on first user interaction if suspended
        const resume = () => {
            if (ctx.state === "suspended") ctx.resume();
            document.removeEventListener("click", resume);
            document.removeEventListener("touchstart", resume);
        };
        document.addEventListener("click", resume);
        document.addEventListener("touchstart", resume);

        ctx.resume().then(() => {
            playAlarm();
            intervalRef.current = setInterval(playAlarm, 1600);
        });

        document.body.style.overflow = "hidden";
        return () => {
            clearInterval(intervalRef.current!);
            ctx.close();
            document.body.style.overflow = "";
            document.removeEventListener("click", resume);
            document.removeEventListener("touchstart", resume);
        };
    }, []);

    // Toggle sound
    useEffect(() => {
        if (!soundOn) {
            clearInterval(intervalRef.current!);
        } else if (audioCtxRef.current) {
            audioCtxRef.current.resume().then(() => {
                playAlarm();
                intervalRef.current = setInterval(playAlarm, 1600);
            });
        }
    }, [soundOn]);

    // Swipe handlers using refs — no stale closure issues
    const handleStart = (clientX: number) => {
        isDraggingRef.current = true;
        startXRef.current = clientX;
        dragXRef.current = 0;
        setDragX(0);
    };

    const handleMove = (clientX: number) => {
        if (!isDraggingRef.current) return;
        const delta = clientX - startXRef.current;
        const clamped = Math.max(-140, Math.min(140, delta));
        dragXRef.current = clamped;
        setDragX(clamped);
    };

    const handleEnd = () => {
        if (!isDraggingRef.current) return;
        isDraggingRef.current = false;
        const current = dragXRef.current;
        if (current > 110) {
            setSwipeState("accept");
            clearInterval(intervalRef.current!);
            setTimeout(() => onTaken(), 500);
        } else if (current < -110) {
            setSwipeState("decline");
            clearInterval(intervalRef.current!);
            setTimeout(() => onNotTaken(), 500);
        } else {
            dragXRef.current = 0;
            setDragX(0);
        }
    };

    // Window-level mouse handlers (always fresh via refs)
    useEffect(() => {
        const onMouseMove = (e: MouseEvent) => handleMove(e.clientX);
        const onMouseUp = () => handleEnd();
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, []);

    const acceptBg = dragX > 50 ? `rgba(34,197,94,${Math.min((dragX - 50) / 90, 1) * 0.7})` : "transparent";
    const declineBg = dragX < -50 ? `rgba(239,68,68,${Math.min((-dragX - 50) / 90, 1) * 0.7})` : "transparent";

    const thumbWidth = 64; // w-16 = 4rem = 64px
    const initialThumbPosition = containerRef.current ? (containerRef.current.offsetWidth - thumbWidth) / 2 : 0;

    return (
        <div
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-between overflow-hidden select-none"
            style={{
                background: "linear-gradient(135deg, #0a0118 0%, #1a0533 30%, #0d1b4b 60%, #001233 100%)",
                touchAction: "none",
            }}
        >
            {/* Stars background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {[...Array(40)].map((_, i) => (
                    <div
                        key={i}
                        className="absolute rounded-full bg-white"
                        style={{
                            width: `${Math.random() * 2.5 + 0.5}px`,
                            height: `${Math.random() * 2.5 + 0.5}px`,
                            top: `${Math.random() * 100}%`,
                            left: `${Math.random() * 100}%`,
                            opacity: Math.random() * 0.6 + 0.2,
                        }}
                    />
                ))}
                {/* Large glowing orbs */}
                <div className="absolute w-80 h-80 rounded-full -top-20 -right-20 opacity-20"
                    style={{ background: "radial-gradient(circle, #7c3aed, transparent 70%)" }} />
                <div className="absolute w-96 h-96 rounded-full -bottom-32 -left-20 opacity-15"
                    style={{ background: "radial-gradient(circle, #0ea5e9, transparent 70%)" }} />
                <div className="absolute w-64 h-64 rounded-full top-1/3 left-1/2 -translate-x-1/2 opacity-10"
                    style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)" }} />
            </div>

            {/* Top bar */}
            <div className="w-full flex items-center justify-between px-6 pt-10 relative z-10">
                <div className="text-white/60 text-sm font-light">Medicine Alarm</div>
                <button
                    onClick={() => setSoundOn(v => !v)}
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"
                >
                    {soundOn ? <Volume2 className="w-5 h-5 text-white/70" /> : <VolumeX className="w-5 h-5 text-white/40" />}
                </button>
            </div>

            {/* Medicine icon + Name */}
            <div className="flex flex-col items-center gap-6 relative z-10 w-full max-w-md mx-auto">
                {/* Pulsing medicine icon with rings */}
                <div className="relative flex items-center justify-center">
                    {/* Animated rings */}
                    <div className="absolute w-48 h-48 rounded-full border border-violet-400/20 animate-ping" style={{ animationDuration: "2s" }} />
                    <div className="absolute w-36 h-36 rounded-full border border-violet-400/30 animate-ping" style={{ animationDuration: "2s", animationDelay: "0.5s" }} />
                    <div
                        className="w-28 h-28 rounded-full flex items-center justify-center shadow-2xl relative"
                        style={{
                            background: "linear-gradient(135deg, #7c3aed 0%, #a855f7 50%, #ec4899 100%)",
                            boxShadow: "0 0 60px rgba(124,58,237,0.6), 0 0 120px rgba(124,58,237,0.3)",
                        }}
                    >
                        <Pill className="w-14 h-14 text-white" />
                    </div>
                </div>

                <div className="text-center px-4 sm:px-8 w-full">
                    <p className="text-white/50 text-sm font-light tracking-widest uppercase mb-3">💊 Medicine Alarm</p>
                    <div className="max-h-[30vh] overflow-y-auto space-y-3 p-1">
                        {medicines.map((med, idx) => (
                            <div key={idx}
                                className="rounded-2xl p-4 border text-center"
                                style={{
                                    background: "rgba(255,255,255,0.07)",
                                    backdropFilter: "blur(20px)",
                                    borderColor: "rgba(255,255,255,0.15)",
                                    boxShadow: "0 8px 32px rgba(124,58,237,0.2)",
                                }}
                            >
                                <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">{med.name}</h1>
                                <div className="flex justify-center gap-3 items-center">
                                    <span className="text-violet-300 font-medium text-base">{med.dosage}</span>
                                    <span className="text-white/20">•</span>
                                    <span
                                        className="text-xs font-semibold px-3 py-1 rounded-full"
                                        style={{ background: "rgba(124,58,237,0.3)", color: "#c4b5fd", border: "1px solid rgba(167,139,250,0.3)" }}
                                    >{formatTime(med.time)}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Swipe area */}
            <div className="w-full px-8 pb-16 relative z-10">
                <p className="text-center text-white/40 text-sm mb-6">
                    ← Swipe left to snooze &nbsp; Swipe right to take →
                </p>

                {/* Track */}
                <div
                    ref={containerRef}
                    className="relative h-20 rounded-full overflow-hidden"
                    style={{
                        background: "rgba(255,255,255,0.07)",
                        border: "1px solid rgba(255,255,255,0.12)",
                    }}
                >
                    {/* Accept overlay */}
                    <div
                        className="absolute inset-0 rounded-full transition-colors duration-100 flex items-center justify-end pr-8"
                        style={{ background: acceptBg }}
                    >
                        {dragX > 60 && (
                            <Check className="w-8 h-8 text-green-400 opacity-80" />
                        )}
                    </div>

                    {/* Decline overlay */}
                    <div
                        className="absolute inset-0 rounded-full transition-colors duration-100 flex items-center justify-start pl-8"
                        style={{ background: declineBg }}
                    >
                        {dragX < -60 && (
                            <X className="w-8 h-8 text-red-400 opacity-80" />
                        )}
                    </div>

                    {/* Left label */}
                    <div className="absolute left-5 top-0 h-full flex items-center pointer-events-none">
                        <span className="text-red-400/70 text-xs font-medium">Snooze</span>
                    </div>

                    {/* Right label */}
                    <div className="absolute right-5 top-0 h-full flex items-center pointer-events-none">
                        <span className="text-green-400/70 text-xs font-medium">Taken ✓</span>
                    </div>

                    {/* Thumb — centered via left:50% -32px + dragX */}
                    <div
                        className="absolute top-2 w-16 h-16 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing shadow-2xl"
                        style={{
                            left: "50%",
                            transform: `translateX(calc(-50% + ${dragX}px))`,
                            transition: isDraggingRef.current ? "none" : "transform 0.25s ease",
                            background: swipeState === "accept"
                                ? "linear-gradient(135deg, #22c55e, #16a34a)"
                                : swipeState === "decline"
                                    ? "linear-gradient(135deg, #ef4444, #dc2626)"
                                    : "linear-gradient(135deg, #7c3aed, #a855f7)",
                            boxShadow: "0 4px 30px rgba(124,58,237,0.6)",
                        }}
                        onMouseDown={e => { e.preventDefault(); handleStart(e.clientX); }}
                        onTouchStart={e => { e.preventDefault(); handleStart(e.touches[0].clientX); }}
                        onTouchMove={e => { e.preventDefault(); handleMove(e.touches[0].clientX); }}
                        onTouchEnd={handleEnd}
                    >
                        {swipeState === "accept" ? (
                            <Check className="w-8 h-8 text-white" />
                        ) : swipeState === "decline" ? (
                            <X className="w-8 h-8 text-white" />
                        ) : (
                            <Pill className="w-8 h-8 text-white" />
                        )}
                    </div>
                </div>

                {/* Quick action buttons */}
                <div className="flex gap-4 mt-6">
                    <button
                        onClick={() => { clearInterval(intervalRef.current!); onNotTaken(); }}
                        className="flex-1 h-14 rounded-2xl flex items-center justify-center gap-2 font-semibold text-sm transition-all active:scale-95"
                        style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5" }}
                    >
                        <X className="w-5 h-5" /> Not Now
                    </button>
                    <button
                        onClick={() => { clearInterval(intervalRef.current!); onTaken(); }}
                        className="flex-1 h-14 rounded-2xl flex items-center justify-center gap-2 font-semibold text-sm transition-all active:scale-95"
                        style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", color: "#86efac" }}
                    >
                        <Check className="w-5 h-5" /> Taken! ✓
                    </button>
                </div>
            </div>
        </div>
    );
}
