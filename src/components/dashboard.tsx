import { useState, useEffect, useRef } from "react";
import { Clock, Pill, CheckCircle2, VolumeX, Volume2, Heart, TrendingUp, History, X as XIcon, AlertTriangle, Info } from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { AlarmScreen } from "./alarm-screen";
import { getCurrentTime24, formatTime } from "../utils/time-utils";
import { supabase } from "../utils/supabase/client";
import { GOOGLE_FIT_CLIENT_ID, GOOGLE_FIT_SCOPES } from "../utils/googleFit";

interface MedicineWithStock {
  id: string | number;
  originalId?: string;
  name: string;
  time: string;
  taken: boolean;
  dosage: string;
  stock?: number;
  stockUnit?: string;
  // New: track HOW it was marked taken
  takenViaAlarm?: boolean;   // true = taken via alarm slide/button
  takenManually?: boolean;   // true = tapped in history log
  alarmMissed?: boolean;     // true = alarm time was past before action
}

export function Dashboard() {
  const [userName, setUserName] = useState("");
  const [medicines, setMedicines] = useState<MedicineWithStock[]>([]);
  const [isGoogleFitConnected, setIsGoogleFitConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showSlideNotification, setShowSlideNotification] = useState(false);
  const [currentMedicines, setCurrentMedicines] = useState<MedicineWithStock[]>([]);
  const lastTriggeredRef = useRef<{ time: string, ids: string[] }>({ time: "", ids: [] });

  const fetchMedicines = async () => {
    try {
      const userId = localStorage.getItem("medibell-user") || "default-user";
      const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;

      const medList: MedicineWithStock[] = [];

      if (data && data.length > 0) {
        data.forEach((item: any) => {
          if (item.times) {
            let parsedTimes = item.times;
            if (typeof parsedTimes === 'string') {
              try { parsedTimes = JSON.parse(parsedTimes); } catch(e) { parsedTimes = [parsedTimes]; }
            }
            if (!Array.isArray(parsedTimes)) parsedTimes = [parsedTimes];

            parsedTimes.forEach((time: string) => {
              medList.push({
                id: `${item.id}_${time}`,
                originalId: item.id,
                name: item.name,
                time: time,
                taken: false,
                dosage: item.dosage,
                stock: item.stock,
                stockUnit: item.stockUnit
              });
            });
          }
        });
      }

      medList.sort((a, b) => a.time.localeCompare(b.time));
      setMedicines(medList);
    } catch (error) {
      console.error("Error fetching dashboard medicines:", error);
      setMedicines([]);
    }
  };

  useEffect(() => { fetchMedicines(); }, []);

  useEffect(() => {
    const savedName = localStorage.getItem('medibell-user-name') || 'User';
    setUserName(savedName);
    if (localStorage.getItem("gfit-connected") === "true") setIsGoogleFitConnected(true);

    const handleUserNameUpdate = () => {
      setUserName(localStorage.getItem('medibell-user-name') || 'User');
    };
    window.addEventListener('userNameUpdated', handleUserNameUpdate);
    return () => window.removeEventListener('userNameUpdated', handleUserNameUpdate);
  }, []);

  const handleConnectGoogleFit = () => {
    setIsConnecting(true);
    const redirectUri = window.location.origin;
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(GOOGLE_FIT_CLIENT_ID)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=token` +
      `&scope=${encodeURIComponent(GOOGLE_FIT_SCOPES)}` +
      `&include_granted_scopes=true` +
      `&prompt=consent`;
    const popup = window.open(authUrl, "Google Fit", "width=500,height=600");
    const checkPopup = setInterval(() => {
      try {
        if (!popup || popup.closed) { clearInterval(checkPopup); setIsConnecting(false); return; }
        if (popup.location.origin === window.location.origin) {
          const hash = popup.location.hash;
          popup.close(); clearInterval(checkPopup);
          if (hash.includes("access_token")) {
            localStorage.setItem("gfit-connected", "true");
            setIsGoogleFitConnected(true);
            toast.success("Google Fit connected! 💪");
          }
          setIsConnecting(false);
        }
      } catch { /* wait */ }
    }, 500);
  };

  const playNotificationSound = () => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const t = ctx.currentTime;
      const playNote = (freq: number, start: number, dur: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(freq, t + start);
        gain.gain.setValueAtTime(0, t + start);
        gain.gain.linearRampToValueAtTime(0.2, t + start + 0.05);
        gain.gain.linearRampToValueAtTime(0, t + start + dur);
        osc.start(t + start);
        osc.stop(t + start + dur);
      };
      [659, 659, 659, 523, 659, 784, 392].forEach((f, i) => playNote(f, i * 0.15, 0.13));
      setTimeout(() => ctx.close(), 2000);
    } catch (e) {}
  };

  // Mark taken from history log (manual tap) — checks if alarm time was already past
  const markMedicineTaken = async (medicineId: string | number) => {
    const takenMed = medicines.find(m => m.id === medicineId);
    if (!takenMed || takenMed.taken) return;

    const alarmWasMissed = Med_isPast(takenMed.time);

    setMedicines(prev => prev.map(med => {
      if (med.id === medicineId) {
        return { ...med, taken: true, takenManually: true, alarmMissed: alarmWasMissed, stock: Math.max(0, (med.stock || 0) - 1) };
      }
      return med;
    }));

    if (takenMed.originalId) {
      try {
        const { data: currentMed } = await supabase.from('medicines').select('stock').eq('id', takenMed.originalId).single();
        if (currentMed && currentMed.stock > 0) {
          await supabase.from('medicines').update({ stock: Math.max(0, currentMed.stock - 1) }).eq('id', takenMed.originalId);
        }
      } catch (err) {}
    }
    playNotificationSound();
    toast.success("Medicine taken! 💊");
  };

  const markMedicineUntaken = async (medicineId: string | number) => {
    const med = medicines.find(m => m.id === medicineId);
    if (!med || !med.taken) return;

    setMedicines(prev => prev.map(m => {
      if (m.id === medicineId) return { ...m, taken: false, takenManually: false, takenViaAlarm: false, alarmMissed: false, stock: (m.stock || 0) + 1 };
      return m;
    }));

    if (med.originalId) {
      try {
        const { data: currentMed } = await supabase.from('medicines').select('stock').eq('id', med.originalId).single();
        if (currentMed !== null) {
          await supabase.from('medicines').update({ stock: (currentMed.stock || 0) + 1 }).eq('id', med.originalId);
        }
      } catch(e) {}
    }
    toast.info("Medicine marked as not taken. Stock restored.");
  };

  // Mark taken via alarm (slide/button)
  const markMedicineTakenViaAlarm = async (medicineId: string | number) => {
    setMedicines(prev => prev.map(med =>
      med.id === medicineId
        ? { ...med, taken: true, takenViaAlarm: true, takenManually: false, alarmMissed: false, stock: Math.max(0, (med.stock || 0) - 1) }
        : med
    ));
  };

  const handleTriggerReminders = (meds: MedicineWithStock[]) => {
    if (showSlideNotification) return;
    setCurrentMedicines(meds);
    setShowSlideNotification(true);
    playNotificationSound();
  };

  useEffect(() => {
    const checkTime = () => {
      const currentTime = getCurrentTime24();
      const triggeredMeds: MedicineWithStock[] = [];

      medicines.forEach(medicine => {
        if (!medicine.taken) {
          let medTime24 = medicine.time;
          if (medicine.time.includes('AM') || medicine.time.includes('PM')) {
            const [time, mod] = medicine.time.split(' ');
            const [h, m] = time.split(':');
            let hr = parseInt(h);
            if (mod === 'PM' && hr !== 12) hr += 12;
            else if (mod === 'AM' && hr === 12) hr = 0;
            medTime24 = `${String(hr).padStart(2, '0')}:${m}`;
          }

          if (medTime24 === currentTime) {
            if (lastTriggeredRef.current.time !== currentTime || !lastTriggeredRef.current.ids.includes(medicine.id.toString())) {
              triggeredMeds.push(medicine);
            }
          }
        }
      });

      if (triggeredMeds.length > 0) {
        lastTriggeredRef.current = { time: currentTime, ids: triggeredMeds.map(m => m.id.toString()) };
        handleTriggerReminders(triggeredMeds);
      }
    };

    checkTime();
    const interval = setInterval(checkTime, 1000);
    return () => clearInterval(interval);
  }, [medicines]);

  const nextMedicine = medicines.filter(m => !m.taken)[0] || null;
  const takenCount = medicines.filter(m => m.taken).length;
  const adherence = medicines.length > 0 ? Math.round((takenCount / medicines.length) * 100) : 100;

  // History: only show entries where something notable happened
  // 1. Alarm missed but taken manually (alarmMissed + takenManually)
  // 2. Taken via alarm but user might want to undo (takenViaAlarm)
  // 3. Alarm missed and still not taken (isPast && !taken)
  const historyMeds = medicines.filter(med => {
    const isPast = Med_isPast(med.time);
    if (med.taken && med.alarmMissed && med.takenManually) return true; // alarm miss, taken manually
    if (med.taken && med.takenViaAlarm) return true;                    // taken via alarm
    if (!med.taken && isPast) return true;                              // missed entirely
    return false;
  });

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good Morning";
    if (h < 17) return "Good Afternoon";
    return "Good Evening";
  };

  return (
    <div className="p-4 md:p-6 space-y-6 min-h-screen">

      {/* Welcome Banner */}
      <div
        className="relative overflow-hidden rounded-3xl p-6 md:p-8 text-center"
        style={{
          background: "linear-gradient(135deg, #4c1d95 0%, #7c3aed 40%, #a855f7 70%, #ec4899 100%)",
          boxShadow: "0 20px 60px rgba(124,58,237,0.5)"
        }}
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full opacity-20" style={{ background: "radial-gradient(circle, white, transparent 70%)" }} />
          <div className="absolute -bottom-10 -left-10 w-48 h-48 rounded-full opacity-10" style={{ background: "radial-gradient(circle, white, transparent 70%)" }} />
        </div>
        <div className="flex items-center justify-center gap-3 mb-2 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-xl border border-white/30">
            <Heart className="w-7 h-7 text-white" />
          </div>
        </div>
        <h1 className="text-3xl md:text-4xl font-black text-white capitalize relative z-10 drop-shadow-lg">
          {getGreeting()}, {userName}!
        </h1>
        <p className="text-white/70 mt-1 text-sm relative z-10">Ready to take care of your health today?</p>
        <Button
          variant="ghost" size="sm"
          onClick={() => setSoundEnabled(!soundEnabled)}
          className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/20 rounded-xl"
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
        </Button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
        <StatCard icon={<Pill />} label="Total Medicines" value={medicines.length} color="blue" />
        <StatCard icon={<CheckCircle2 />} label="Taken Today" value={takenCount} color="emerald" />
        <StatCard icon={<Clock />} label="Pending" value={medicines.length - takenCount} color="amber" />
        <StatCard icon={<TrendingUp />} label="Adherence" value={`${adherence}%`} color="violet" />
      </div>

      {/* Next Medicine */}
      {nextMedicine ? (
        <div
          className="relative overflow-hidden rounded-3xl p-8 text-center group"
          style={{
            background: "linear-gradient(135deg, rgba(124,58,237,0.18) 0%, rgba(168,85,247,0.12) 50%, rgba(236,72,153,0.12) 100%)",
            border: "1.5px solid rgba(167,139,250,0.3)",
            backdropFilter: "blur(20px)",
            boxShadow: "0 8px 40px rgba(124,58,237,0.15), inset 0 1px 0 rgba(255,255,255,0.2)",
            transition: "box-shadow 0.3s, transform 0.3s"
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.boxShadow = "0 16px 60px rgba(124,58,237,0.35), inset 0 1px 0 rgba(255,255,255,0.2)";
            (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 40px rgba(124,58,237,0.15), inset 0 1px 0 rgba(255,255,255,0.2)";
            (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
          }}
        >
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #7c3aed, transparent 70%)" }} />
            <div className="absolute -bottom-10 -left-10 w-40 h-40 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)" }} />
          </div>

          <p className="text-xs font-bold uppercase tracking-widest mb-5 relative z-10" style={{ color: "rgba(167,139,250,0.9)" }}>
            ⏰ Next Medicine Due
          </p>
          <div
            className="w-20 h-20 mx-auto mb-5 rounded-2xl flex items-center justify-center shadow-2xl relative z-10"
            style={{
              background: "linear-gradient(135deg, #7c3aed, #a855f7, #ec4899)",
              boxShadow: "0 0 40px rgba(124,58,237,0.6)"
            }}
          >
            <Pill className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-3xl font-black mb-2 text-slate-800 relative z-10">{nextMedicine.name}</h3>
          <p className="text-slate-500 text-lg mb-1 relative z-10">{nextMedicine.dosage}</p>
          <div
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold text-base relative z-10 mt-1"
            style={{
              background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(236,72,153,0.15))",
              border: "1px solid rgba(167,139,250,0.4)",
              color: "#6d28d9"
            }}
          >
            <Clock className="w-4 h-4" />
            {formatTime(nextMedicine.time)}
          </div>
        </div>
      ) : (
        <div
          className="rounded-3xl p-12 text-center"
          style={{
            background: "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(5,150,105,0.1))",
            border: "1.5px solid rgba(52,211,153,0.3)",
            backdropFilter: "blur(20px)"
          }}
        >
          <div className="w-24 h-24 mx-auto mb-6 rounded-3xl flex items-center justify-center shadow-xl"
            style={{ background: "linear-gradient(135deg, #10b981, #059669)", boxShadow: "0 0 40px rgba(16,185,129,0.4)" }}>
            <CheckCircle2 className="w-12 h-12 text-white" />
          </div>
          <h3 className="text-3xl font-bold text-emerald-700 mb-2">All Done! 🎉</h3>
          <p className="text-emerald-600">You've taken all medicines for today.</p>
        </div>
      )}

      {/* Today's Medicine Log — Today's full list (toggle taken/untaken) */}
      <div
        className="rounded-3xl overflow-hidden shadow-xl"
        style={{
          background: "rgba(255,255,255,0.65)",
          backdropFilter: "blur(20px)",
          border: "1.5px solid rgba(200,200,255,0.35)",
          boxShadow: "0 8px 40px rgba(124,58,237,0.08)"
        }}
      >
        <div className="flex items-center gap-3 px-6 py-4 border-b border-white/40"
          style={{ background: "linear-gradient(90deg, rgba(124,58,237,0.07), rgba(236,72,153,0.04))" }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(135deg, #4c1d95, #7c3aed)" }}>
            <Pill className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800">Today's Medicine Log</h3>
            <p className="text-xs text-slate-500">Tap to toggle taken / missed status</p>
          </div>
        </div>
        <div className="divide-y divide-white/30">
          {medicines.length === 0 ? (
            <p className="text-center text-slate-400 py-8">No medicines scheduled today.</p>
          ) : (
            medicines.map(med => {
              const isPast = Med_isPast(med.time);
              const status = med.taken ? "taken" : isPast ? "missed" : "upcoming";
              return (
                <div
                  key={med.id}
                  className="flex items-center gap-4 px-6 py-4 transition-all duration-200 cursor-pointer"
                  style={{ transition: "background 0.2s" }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(124,58,237,0.06)"}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}
                >
                  <button
                    onClick={() => med.taken ? markMedicineUntaken(med.id) : markMedicineTaken(med.id)}
                    className="shrink-0 transition-all active:scale-90"
                    style={{
                      width: 42, height: 42, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                      background: status === "taken"
                        ? "linear-gradient(135deg, #10b981, #059669)"
                        : status === "missed"
                        ? "rgba(239,68,68,0.1)"
                        : "rgba(148,163,184,0.15)",
                      border: status === "taken"
                        ? "none"
                        : status === "missed"
                        ? "2px solid rgba(239,68,68,0.4)"
                        : "2px solid rgba(148,163,184,0.3)",
                      boxShadow: status === "taken" ? "0 4px 16px rgba(16,185,129,0.35)" : "none"
                    }}
                  >
                    {status === "taken"
                      ? <CheckCircle2 style={{ width: 20, height: 20, color: "white" }} />
                      : status === "missed"
                      ? <XIcon style={{ width: 20, height: 20, color: "#ef4444" }} />
                      : <Clock style={{ width: 20, height: 20, color: "#94a3b8" }} />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate" style={{
                      color: status === "taken" ? "#059669" : status === "missed" ? "#dc2626" : "#1e293b",
                      textDecoration: status === "taken" ? "line-through" : "none"
                    }}>{med.name}</p>
                    <p className="text-xs text-slate-500">{med.dosage} • {formatTime(med.time)}</p>
                  </div>
                  <span
                    className="text-xs font-bold px-3 py-1 rounded-full shrink-0"
                    style={{
                      background: status === "taken"
                        ? "rgba(16,185,129,0.15)"
                        : status === "missed"
                        ? "rgba(239,68,68,0.12)"
                        : "rgba(148,163,184,0.12)",
                      color: status === "taken" ? "#059669" : status === "missed" ? "#dc2626" : "#64748b",
                      border: `1px solid ${status === "taken" ? "rgba(16,185,129,0.3)" : status === "missed" ? "rgba(239,68,68,0.25)" : "rgba(148,163,184,0.2)"}`
                    }}
                  >
                    {status === "taken" ? "✓ Taken" : status === "missed" ? "✗ Missed" : "⏳ Upcoming"}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── History Section ── only notable entries */}
      {historyMeds.length > 0 && (
        <div
          className="rounded-3xl overflow-hidden shadow-xl"
          style={{
            background: "rgba(255,255,255,0.60)",
            backdropFilter: "blur(20px)",
            border: "1.5px solid rgba(251,191,36,0.3)",
            boxShadow: "0 8px 40px rgba(251,191,36,0.08)"
          }}
        >
          <div className="flex items-center gap-3 px-6 py-4 border-b border-white/40"
            style={{ background: "linear-gradient(90deg, rgba(251,191,36,0.1), rgba(245,158,11,0.05))" }}>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
              style={{ background: "linear-gradient(135deg, #d97706, #f59e0b)" }}>
              <History className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800">Medicine History</h3>
              <p className="text-xs text-slate-500">Missed alarms · Manual corrections · Alarm errors</p>
            </div>
          </div>
          <div className="divide-y divide-white/30">
            {historyMeds.map(med => {
              const isPast = Med_isPast(med.time);

              // Case 1: Alarm missed, taken manually later
              if (med.taken && med.alarmMissed && med.takenManually) {
                return (
                  <HistoryRow key={med.id}
                    med={med}
                    icon={<AlertTriangle style={{ width: 18, height: 18, color: "#f59e0b" }} />}
                    iconBg="rgba(251,191,36,0.15)"
                    iconBorder="rgba(251,191,36,0.4)"
                    label="Alarm Missed → Taken Manually"
                    labelColor="#b45309"
                    tagBg="rgba(251,191,36,0.15)"
                    tagColor="#b45309"
                    tagBorder="rgba(251,191,36,0.3)"
                    tag="⚠ Took late"
                    onUndo={() => markMedicineUntaken(med.id)}
                  />
                );
              }

              // Case 2: Taken via alarm (normal alarm acceptance)
              if (med.taken && med.takenViaAlarm) {
                return (
                  <HistoryRow key={med.id}
                    med={med}
                    icon={<CheckCircle2 style={{ width: 18, height: 18, color: "#10b981" }} />}
                    iconBg="rgba(16,185,129,0.12)"
                    iconBorder="rgba(16,185,129,0.3)"
                    label="Taken via Alarm"
                    labelColor="#059669"
                    tagBg="rgba(16,185,129,0.12)"
                    tagColor="#059669"
                    tagBorder="rgba(16,185,129,0.25)"
                    tag="✓ On time"
                    onUndo={() => markMedicineUntaken(med.id)}
                    undoLabel="Undo (Took by mistake?)"
                  />
                );
              }

              // Case 3: Missed entirely (past time, not taken)
              if (!med.taken && isPast) {
                return (
                  <HistoryRow key={med.id}
                    med={med}
                    icon={<XIcon style={{ width: 18, height: 18, color: "#ef4444" }} />}
                    iconBg="rgba(239,68,68,0.1)"
                    iconBorder="rgba(239,68,68,0.35)"
                    label="Alarm Missed — Not Taken"
                    labelColor="#dc2626"
                    tagBg="rgba(239,68,68,0.1)"
                    tagColor="#dc2626"
                    tagBorder="rgba(239,68,68,0.25)"
                    tag="✗ Missed"
                    onTake={() => markMedicineTaken(med.id)}
                    takeLabel="Mark as Taken"
                  />
                );
              }

              return null;
            })}
          </div>
        </div>
      )}

      {!isGoogleFitConnected && (
        <div className="flex justify-center">
          <Button
            onClick={handleConnectGoogleFit}
            disabled={isConnecting}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isConnecting ? "Connecting..." : "Connect Google Fit"}
          </Button>
        </div>
      )}

      {showSlideNotification && currentMedicines.length > 0 && (
        <AlarmScreen
          medicines={currentMedicines.map(m => ({ name: m.name, dosage: m.dosage, time: formatTime(m.time) }))}
          onTaken={() => {
            currentMedicines.forEach(m => markMedicineTakenViaAlarm(m.id));
            setShowSlideNotification(false);
          }}
          onNotTaken={() => setShowSlideNotification(false)}
        />
      )}
    </div>
  );
}

// ── History Row Component ──
function HistoryRow({ med, icon, iconBg, iconBorder, label, labelColor, tagBg, tagColor, tagBorder, tag, onUndo, undoLabel, onTake, takeLabel }: any) {
  return (
    <div
      className="flex items-center gap-4 px-6 py-4 transition-all duration-200"
      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(251,191,36,0.05)"}
      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}
    >
      <div style={{
        width: 42, height: 42, borderRadius: "50%", flexShrink: 0,
        background: iconBg, border: `2px solid ${iconBorder}`,
        display: "flex", alignItems: "center", justifyContent: "center"
      }}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold truncate" style={{ color: labelColor }}>{med.name}</p>
        <p className="text-xs text-slate-500">{med.dosage} • {formatTime(med.time)}</p>
        <p className="text-xs mt-0.5" style={{ color: labelColor, opacity: 0.8 }}>{label}</p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-xs font-bold px-3 py-1 rounded-full"
          style={{ background: tagBg, color: tagColor, border: `1px solid ${tagBorder}` }}>
          {tag}
        </span>
        {onUndo && (
          <button
            onClick={onUndo}
            className="text-xs underline transition-all"
            style={{ color: "#94a3b8", cursor: "pointer" }}
            onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = "#dc2626"}
            onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = "#94a3b8"}
          >
            {undoLabel || "Undo"}
          </button>
        )}
        {onTake && (
          <button
            onClick={onTake}
            className="text-xs font-semibold px-2 py-0.5 rounded-lg transition-all"
            style={{ background: "rgba(16,185,129,0.12)", color: "#059669", border: "1px solid rgba(16,185,129,0.25)" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(16,185,129,0.25)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(16,185,129,0.12)"; }}
          >
            {takeLabel || "Mark Taken"}
          </button>
        )}
      </div>
    </div>
  );
}

function Med_isPast(time: string): boolean {
  const now = new Date();
  let t = time;
  if (t.includes('AM') || t.includes('PM')) {
    const [tp, mod] = t.split(' ');
    const [h, m] = tp.split(':');
    let hr = parseInt(h);
    if (mod === 'PM' && hr !== 12) hr += 12;
    else if (mod === 'AM' && hr === 12) hr = 0;
    t = `${String(hr).padStart(2,'0')}:${m}`;
  }
  const [hh, mm] = t.split(':').map(Number);
  const medDate = new Date();
  medDate.setHours(hh, mm, 0, 0);
  return now > medDate;
}

function StatCard({ icon, label, value, color }: any) {
  const styles: any = {
    blue: {
      bg: "linear-gradient(135deg, rgba(59,130,246,0.15), rgba(6,182,212,0.12))",
      border: "rgba(59,130,246,0.3)",
      iconBg: "linear-gradient(135deg, #3b82f6, #0891b2)",
      iconShadow: "0 4px 20px rgba(59,130,246,0.4)",
      textColor: "#1d4ed8",
      hoverShadow: "0 12px 40px rgba(59,130,246,0.25)"
    },
    emerald: {
      bg: "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(5,150,105,0.12))",
      border: "rgba(16,185,129,0.3)",
      iconBg: "linear-gradient(135deg, #10b981, #059669)",
      iconShadow: "0 4px 20px rgba(16,185,129,0.4)",
      textColor: "#065f46",
      hoverShadow: "0 12px 40px rgba(16,185,129,0.25)"
    },
    amber: {
      bg: "linear-gradient(135deg, rgba(245,158,11,0.15), rgba(217,119,6,0.12))",
      border: "rgba(245,158,11,0.3)",
      iconBg: "linear-gradient(135deg, #f59e0b, #d97706)",
      iconShadow: "0 4px 20px rgba(245,158,11,0.4)",
      textColor: "#92400e",
      hoverShadow: "0 12px 40px rgba(245,158,11,0.25)"
    },
    violet: {
      bg: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(168,85,247,0.12))",
      border: "rgba(124,58,237,0.3)",
      iconBg: "linear-gradient(135deg, #7c3aed, #a855f7)",
      iconShadow: "0 4px 20px rgba(124,58,237,0.4)",
      textColor: "#4c1d95",
      hoverShadow: "0 12px 40px rgba(124,58,237,0.25)"
    },
  };
  const s = styles[color];
  return (
    <div
      style={{
        background: s.bg,
        border: `1.5px solid ${s.border}`,
        borderRadius: 20,
        backdropFilter: "blur(16px)",
        padding: "20px",
        display: "flex",
        alignItems: "center",
        gap: 14,
        boxShadow: `0 4px 20px ${s.border}`,
        transition: "transform 0.25s, box-shadow 0.25s",
        cursor: "default"
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.transform = "translateY(-4px) scale(1.02)";
        (e.currentTarget as HTMLElement).style.boxShadow = s.hoverShadow;
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.transform = "translateY(0) scale(1)";
        (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 20px ${s.border}`;
      }}
    >
      <div style={{
        width: 48, height: 48, borderRadius: 14, flexShrink: 0,
        background: s.iconBg, boxShadow: s.iconShadow,
        display: "flex", alignItems: "center", justifyContent: "center", color: "white"
      }}>
        {icon}
      </div>
      <div>
        <p style={{ fontSize: 12, color: "#64748b", marginBottom: 2 }}>{label}</p>
        <p style={{ fontSize: 24, fontWeight: 900, color: s.textColor, lineHeight: 1 }}>{value}</p>
      </div>
    </div>
  );
}