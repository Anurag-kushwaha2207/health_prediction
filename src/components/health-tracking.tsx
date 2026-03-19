import { useState, useEffect, useCallback, useMemo } from "react";
import { formatTime } from "../utils/time-utils";
import { Plus, Calendar, TrendingUp, TrendingDown, Heart, Activity, Thermometer, Weight, Upload, Watch, RefreshCcw, Smartphone, CheckCircle2, Download, Eye, Zap, Moon, Orbit, Flame, MapPin, Timer, Droplets, Scale, Footprints, CloudOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, ReferenceArea } from "recharts";
import { toast } from "sonner";
import { projectId } from "../utils/supabase/info";
import { GOOGLE_FIT_CLIENT_ID, GOOGLE_FIT_SCOPES, fetchAllGoogleFitData } from "../utils/googleFit";

const getVitalContext = (type: string) => {
  switch (type) {
    case 'Blood Pressure': return { normal: '120/80', risk: '> 140/90 (High)' };
    case 'Heart Rate': return { normal: '60-100 bpm', risk: '< 60 or > 100 bpm' };
    case 'Body Temperature': return { normal: '97-99 °F', risk: '> 100.4 °F (Fever)' };
    case 'Steps Taken': return { normal: '10,000+ per day', risk: '< 5,000 per day' };
    case 'Sleep Time': return { normal: '7-9 hours', risk: '< 6 hours' };
    case 'Calories Burned': return { normal: '2,000-2,500 kcal', risk: '< 1,500 kcal' };
    case 'Distance Covered': return { normal: '5+ km', risk: '< 2 km' };
    case 'Hydration': return { normal: '8+ glasses', risk: '< 4 glasses' };
    case 'Blood Sugar': return { normal: '70-100 mg/dL', risk: '> 126 mg/dL' };
    case 'SpO2': return { normal: '95-100%', risk: '< 90% (Low Oxygen)' };
    default: return null;
  }
};

export function HealthTracking() {
  const [isAddVitalDialogOpen, setIsAddVitalDialogOpen] = useState(false);
  const [isAddSymptomDialogOpen, setIsAddSymptomDialogOpen] = useState(false);
  const [vitals, setVitals] = useState<any[]>([]);
  const [symptoms, setSymptoms] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Google Fit Real States
  const [isGoogleFitConnected, setIsGoogleFitConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [googleFitAccessToken, setGoogleFitAccessToken] = useState<string | null>(null);
  const [googleFitData, setGoogleFitData] = useState<any>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const userId = localStorage.getItem("medibell-user") || "guest";

  const fetchHealthData = async () => {
    try {
      // Fetch vitals
      const vitalsRes = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/vitals`, {
        headers: { "X-User-Id": userId }
      });
      const vitalsData = await vitalsRes.json();

      // Fetch symptoms
      const symptomsRes = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/symptoms`, {
        headers: { "X-User-Id": userId }
      });
      const symptomsData = await symptomsRes.json();

      if (vitalsData.items && vitalsData.items.length > 0) {
        const now = new Date();
        const validVitals: any[] = [];

        // Check for vitals older than 15 days to delete
        for (const v of vitalsData.items) {
          let keep = true;
          if (v.date && v.date !== "Today" && v.date !== "Latest" && v.date !== "Past Record") {
            const vDate = new Date(v.date);
            const diffTime = Math.abs(now.getTime() - vDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays > 15 && v.id) {
              keep = false;
              // Delete old vital from Supabase KV
              fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/vitals/${v.id}`, {
                method: "DELETE",
                headers: { "X-User-Id": userId }
              }).catch(e => console.error("Failed to delete old vital", e));
            }
          }

          if (keep) {
            validVitals.push({
              ...v,
              icon: v.type === 'Weight' ? Weight : v.type === 'Heart Rate' ? Activity : v.type === 'Body Temperature' ? Thermometer : v.type === 'Steps Taken' ? Zap : Heart,
              color: v.type === 'Steps Taken' ? "text-amber-500" : v.type === 'Weight' ? "text-blue-600" : "text-green-600"
            });
          }
        }
        setVitals(validVitals);
      } else {
        setVitals(defaultVitals);
      }

      if (symptomsData.items && symptomsData.items.length > 0) {
        setSymptoms(symptomsData.items);
      } else {
        setSymptoms(defaultSymptoms);
      }
    } catch (error) {
      console.error("Error fetching health data:", error);
      setVitals(defaultVitals);
      setSymptoms(defaultSymptoms);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHealthData();
  }, [userId]);

  // Fetch real data from Google Fit API using access token
  const syncGoogleFitData = useCallback(async (token: string) => {
    setIsSyncing(true);
    toast.loading("Syncing data from Google Fit...", { id: "gfit-sync" });
    try {
      const data = await fetchAllGoogleFitData(token);
      setGoogleFitData(data);
      setLastSyncTime(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));

      // Update vitals with real Google Fit data
      const realVitals: any[] = [];

      // Latest steps
      if (data.steps.length > 0) {
        const todaySteps = data.steps[data.steps.length - 1];
        realVitals.push({
          id: "gfit-steps",
          type: "Steps Taken",
          value: todaySteps.steps.toString(),
          unit: "steps",
          date: todaySteps.date,
          time: "Today",
          status: todaySteps.steps >= 10000 ? "Excellent" : todaySteps.steps >= 5000 ? "Active" : "Low",
          icon: Zap,
          color: "text-amber-500",
          source: "Google Fit"
        });
      }

      // Latest heart rate
      if (data.heartRate.length > 0) {
        const latestHr = data.heartRate[data.heartRate.length - 1];
        realVitals.push({
          id: "gfit-hr",
          type: "Heart Rate",
          value: latestHr.hr.toString(),
          unit: "bpm",
          date: "Today",
          time: latestHr.time,
          status: latestHr.hr >= 60 && latestHr.hr <= 100 ? "Normal" : "Alert",
          icon: Activity,
          color: "text-rose-500",
          source: "Google Fit"
        });
      }

      // Weight
      if (data.weight) {
        realVitals.push({
          id: "gfit-weight",
          type: "Weight",
          value: data.weight.toString(),
          unit: "kg",
          date: "Latest",
          time: "",
          status: "Normal",
          icon: Weight,
          color: "text-blue-600",
          source: "Google Fit"
        });
      }

      // Body temperature
      if (data.bodyTemperature) {
        realVitals.push({
          id: "gfit-temp",
          type: "Body Temperature",
          value: data.bodyTemperature.toString(),
          unit: "°C",
          date: "Latest",
          time: "",
          status: data.bodyTemperature >= 36.1 && data.bodyTemperature <= 37.2 ? "Normal" : "Alert",
          icon: Thermometer,
          color: "text-green-600",
          source: "Google Fit"
        });
      }

      // Blood pressure
      if (data.bloodPressure.length > 0) {
        const latestBp = data.bloodPressure[data.bloodPressure.length - 1];
        realVitals.push({
          id: "gfit-bp",
          type: "Blood Pressure",
          value: `${latestBp.systolic}/${latestBp.diastolic}`,
          unit: "mmHg",
          date: latestBp.date,
          time: "",
          status: latestBp.systolic <= 120 && latestBp.diastolic <= 80 ? "Normal" : "High",
          icon: Heart,
          color: "text-green-600",
          source: "Google Fit"
        });
      }

      // Calories burned (today)
      if (data.calories.length > 0) {
        const todayCal = data.calories[data.calories.length - 1];
        realVitals.push({
          id: "gfit-cal",
          type: "Calories Burned",
          value: todayCal.calories.toString(),
          unit: "kcal",
          date: todayCal.date,
          time: "Today",
          status: todayCal.calories >= 2000 ? "Active" : todayCal.calories >= 1000 ? "Normal" : "Low",
          icon: Flame,
          color: "text-orange-500",
          source: "Google Fit"
        });
      }

      // Distance walked/run (today)
      if (data.distance.length > 0) {
        const todayDist = data.distance[data.distance.length - 1];
        realVitals.push({
          id: "gfit-dist",
          type: "Distance",
          value: todayDist.km.toString(),
          unit: "km",
          date: todayDist.date,
          time: "Today",
          status: todayDist.km >= 5 ? "Excellent" : todayDist.km >= 2 ? "Active" : "Low",
          icon: MapPin,
          color: "text-cyan-600",
          source: "Google Fit"
        });
      }

      // Active minutes (today)
      if (data.activeMinutes.length > 0) {
        const todayMins = data.activeMinutes[data.activeMinutes.length - 1];
        realVitals.push({
          id: "gfit-active",
          type: "Active Minutes",
          value: todayMins.minutes.toString(),
          unit: "min",
          date: todayMins.date,
          time: "Today",
          status: todayMins.minutes >= 30 ? "Active" : "Low",
          icon: Timer,
          color: "text-violet-500",
          source: "Google Fit"
        });
      }

      // SpO2
      if (data.spo2) {
        realVitals.push({
          id: "gfit-spo2",
          type: "SpO2 (Oxygen)",
          value: data.spo2.toString(),
          unit: "%",
          date: "Latest",
          time: "",
          status: data.spo2 >= 95 ? "Normal" : data.spo2 >= 90 ? "Low" : "Critical",
          icon: Droplets,
          color: "text-sky-500",
          source: "Google Fit"
        });
      }

      // BMI (calculated from weight & height)
      if (data.bmi) {
        let bmiStatus = "Normal";
        if (data.bmi < 18.5) bmiStatus = "Underweight";
        else if (data.bmi >= 25 && data.bmi < 30) bmiStatus = "Overweight";
        else if (data.bmi >= 30) bmiStatus = "Obese";
        realVitals.push({
          id: "gfit-bmi",
          type: "BMI",
          value: data.bmi.toString(),
          unit: "kg/m²",
          date: "Latest",
          time: "",
          status: bmiStatus,
          icon: Scale,
          color: "text-indigo-500",
          source: "Google Fit"
        });
      }

      // Height
      if (data.height) {
        realVitals.push({
          id: "gfit-height",
          type: "Height",
          value: (data.height * 100).toFixed(0),
          unit: "cm",
          date: "Latest",
          time: "",
          status: "Normal",
          icon: TrendingUp,
          color: "text-teal-500",
          source: "Google Fit"
        });
      }

      // Sleep (latest)
      if (data.sleep.length > 0) {
        const latestSleep = data.sleep[data.sleep.length - 1];
        realVitals.push({
          id: "gfit-sleep",
          type: "Sleep",
          value: latestSleep.hours.toString(),
          unit: "hours",
          date: latestSleep.date,
          time: "",
          status: latestSleep.quality,
          icon: Moon,
          color: "text-indigo-400",
          source: "Google Fit"
        });
      }

      // Save full dataset to global state for health predictor
      console.log('google fit raw data:', data);
      setGoogleFitData(data); // Add this state update
      localStorage.setItem("gfit-last-data", JSON.stringify(data));

      // If we got real data, use it; otherwise keep defaults + show message
      if (realVitals.length > 0) {
        setVitals(realVitals);
        toast.success(`Google Fit synced! Found ${realVitals.length} health metrics 🎉`, { id: "gfit-sync" });
      } else {
        toast.success("Google Fit connected! No recent data found — data will appear once you track activities in Google Fit.", { id: "gfit-sync" });
      }
    } catch (error: any) {
      console.error("Error syncing Google Fit:", error);
      toast.error("Failed to sync data. Please try again.", { id: "gfit-sync" });
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Real Google OAuth login + Fit connection
  const handleConnectGoogleFit = () => {
    setIsSyncing(true);

    // Build the Google OAuth URL
    const redirectUri = window.location.origin;
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(GOOGLE_FIT_CLIENT_ID)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=token` +
      `&scope=${encodeURIComponent(GOOGLE_FIT_SCOPES)}` +
      `&include_granted_scopes=true` +
      `&prompt=consent`;

    // Open popup for Google Login
    const popup = window.open(authUrl, "Google Fit Login", "width=500,height=600,left=200,top=100");

    // Listen for the redirect with the token
    const checkPopup = setInterval(() => {
      try {
        if (!popup || popup.closed) {
          clearInterval(checkPopup);
          setIsSyncing(false);
          return;
        }
        // Check if popup has redirected back to our origin
        if (popup.location.origin === window.location.origin) {
          const hash = popup.location.hash;
          popup.close();
          clearInterval(checkPopup);

          if (hash.includes("access_token")) {
            const params = new URLSearchParams(hash.substring(1));
            const accessToken = params.get("access_token");
            if (accessToken) {
              setGoogleFitAccessToken(accessToken);
              setIsGoogleFitConnected(true);
              localStorage.setItem("gfit-connected", "true");
              syncGoogleFitData(accessToken);
            } else {
              toast.error("Could not get access token");
              setIsSyncing(false);
            }
          } else {
            toast.error("Login cancelled or failed");
            setIsSyncing(false);
          }
        }
      } catch {
        // Cross-origin error means popup hasn't redirected yet — this is normal, just wait
      }
    }, 500);
  };

  // Re-sync button handler
  const handleResync = () => {
    if (googleFitAccessToken) {
      syncGoogleFitData(googleFitAccessToken);
    } else {
      // Token expired, re-authenticate
      handleConnectGoogleFit();
    }
  };

  const handleAddVital = async (vitalData: any) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/vitals`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-User-Id": userId },
        body: JSON.stringify({ ...vitalData, status: "Normal" })
      });

      if (response.ok) {
        toast.success("Vital signs recorded! 📊");
        setIsAddVitalDialogOpen(false);
        fetchHealthData();
      } else {
        toast.error("Failed to record vital");
      }
    } catch (error) {
      console.error("Error saving vital:", error);
      toast.error("An error occurred");
    }
  };

  const handleAddSymptom = async (symptomData: any) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-70469d28/kv/symptoms`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-User-Id": userId },
        body: JSON.stringify(symptomData)
      });

      if (response.ok) {
        toast.success("Symptom logged! 🤒");
        setIsAddSymptomDialogOpen(false);
        fetchHealthData();
      } else {
        toast.error("Failed to log symptom");
      }
    } catch (error) {
      console.error("Error saving symptom:", error);
      toast.error("An error occurred");
    }
  };

  const handleDownloadReport = (reportName: string) => {
    const t = toast.loading(`Generating ${reportName}...`);
    setTimeout(() => {
      toast.dismiss(t);
      toast.success(`${reportName} downloaded successfully! 📄`);
    }, 1500);
  };

  const handleViewReport = (reportName: string) => {
    toast.info(`Opening ${reportName}...`);
  };

  const defaultVitals: any[] = []; // No dummy data - connect Google Fit for real data

  const defaultSymptoms: any[] = []; // No dummy data - user logs their own symptoms

  // Derived data for charts
  const bloodPressureData = vitals
    .filter(v => v.type === "Blood Pressure")
    .map(v => {
      const [systolic, diastolic] = v.value.split('/').map(Number);
      return { date: v.date, systolic, diastolic };
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Only show real/user-entered BP data, no dummy fallback
  const bpChartData = bloodPressureData;

  const stepsChartData = vitals
    .filter(v => v.type === "Steps Taken")
    .map(v => ({ date: v.date, steps: Number(v.value) }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Only show real steps data
  const sChartData = stepsChartData;

  // Only show real sleep data from Google Fit
  const sleepData: any[] = [];

  const symptomFreqMap = symptoms.reduce((acc: any, s: any) => {
    acc[s.symptom] = (acc[s.symptom] || 0) + 1;
    return acc;
  }, {});

  // When Google Fit connected: ONLY show real data, NO dummy fallbacks
  const hrChartData = (isGoogleFitConnected && googleFitData?.heartRate?.length > 0)
    ? googleFitData.heartRate
    : isGoogleFitConnected ? [] // No fake data - empty means "no data"
      : []; // Not connected = also empty

  // BP data - real only
  const bpEnhancedData = (isGoogleFitConnected && googleFitData?.bloodPressure?.length > 0)
    ? googleFitData.bloodPressure
    : isGoogleFitConnected ? [] // No fake data
      : bpChartData; // When NOT connected, show demo chart (before connection)

  // Steps chart - real only when connected
  const stepsChartFinal = (isGoogleFitConnected && googleFitData?.steps?.length > 0)
    ? googleFitData.steps
    : isGoogleFitConnected ? [] : sChartData;

  // Sleep chart - real only when connected
  const sleepChartFinal = (isGoogleFitConnected && googleFitData?.sleep?.length > 0)
    ? googleFitData.sleep
    : isGoogleFitConnected ? [] : sleepData;

  // Calories chart - real only
  const caloriesChartFinal = (isGoogleFitConnected && googleFitData?.calories?.length > 0)
    ? googleFitData.calories : [];

  // Distance chart - real only
  const distanceChartFinal = (isGoogleFitConnected && googleFitData?.distance?.length > 0)
    ? googleFitData.distance : [];

  const historyVitals = useMemo(() => {
    let list: any[] = [];
    if (isGoogleFitConnected && googleFitData) {
      if (googleFitData.steps) googleFitData.steps.forEach((s: any, i: number) => list.push({ id: `hist-steps-${i}`, type: "Steps Taken", value: s.steps.toString(), unit: "steps", date: s.date, time: "EOD", status: s.steps >= 10000 ? "Excellent" : s.steps >= 5000 ? "Active" : "Low", icon: Zap, color: "text-amber-500", source: "Google Fit" }));
      if (googleFitData.heartRate) googleFitData.heartRate.forEach((h: any, i: number) => list.push({ id: `hist-hr-${i}`, type: "Heart Rate", value: h.hr.toString(), unit: "bpm", date: h.date || "Past Record", time: h.time || "Daily", status: h.hr >= 60 && h.hr <= 100 ? "Normal" : "Alert", icon: Activity, color: "text-rose-500", source: "Google Fit" }));
      if (googleFitData.bloodPressure) googleFitData.bloodPressure.forEach((b: any, i: number) => list.push({ id: `hist-bp-${i}`, type: "Blood Pressure", value: `${b.systolic}/${b.diastolic}`, unit: "mmHg", date: b.date, time: b.time || "EOD", status: b.systolic <= 120 && b.diastolic <= 80 ? "Normal" : "High", icon: Heart, color: "text-green-600", source: "Google Fit" }));
      if (googleFitData.calories) googleFitData.calories.forEach((c: any, i: number) => list.push({ id: `hist-cal-${i}`, type: "Calories Burned", value: c.calories.toString(), unit: "kcal", date: c.date, time: "EOD", status: c.calories >= 2000 ? "Active" : c.calories >= 1000 ? "Normal" : "Low", icon: Flame, color: "text-orange-500", source: "Google Fit" }));
      if (googleFitData.distance) googleFitData.distance.forEach((d: any, i: number) => list.push({ id: `hist-dist-${i}`, type: "Distance", value: d.km.toString(), unit: "km", date: d.date, time: "EOD", status: d.km >= 5 ? "Excellent" : d.km >= 2 ? "Active" : "Low", icon: MapPin, color: "text-cyan-600", source: "Google Fit" }));
    }
    // Mix in manually added vitals
    vitals.forEach(v => { if (v.source !== "Google Fit") list.push(v); });
    return list.reverse(); // Latest ones basically at the top since we appended chronologically.
  }, [googleFitData, isGoogleFitConnected, vitals]);


  const symptomFrequency = Object.keys(symptomFreqMap).length > 0
    ? Object.entries(symptomFreqMap).map(([symptom, count]) => ({ symptom, count }))
    : [];

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "mild": return "bg-green-100 text-green-800";
      case "moderate": return "bg-yellow-100 text-yellow-800";
      case "severe": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/doctor_sticker.png"
            alt="Doctor Care"
            className="w-14 h-14 object-contain drop-shadow-md"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 bg-clip-text text-transparent">Vitals Dashboard</h1>
            <p className="text-sm sm:text-base text-muted-foreground mt-1">Monitor your vitals, symptoms, and health trends</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Dialog open={isAddVitalDialogOpen} onOpenChange={setIsAddVitalDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Plus className="w-4 h-4" />
                Add Vital
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Vital Signs</DialogTitle>
                <DialogDescription>
                  Record your vital signs like blood pressure, heart rate, weight, and temperature.
                </DialogDescription>
              </DialogHeader>
              <AddVitalForm onClose={() => setIsAddVitalDialogOpen(false)} onAdd={handleAddVital} />
            </DialogContent>
          </Dialog>

          <Dialog open={isAddSymptomDialogOpen} onOpenChange={setIsAddSymptomDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Log Symptom
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Log Symptom</DialogTitle>
                <DialogDescription>
                  Record any symptoms or health concerns you're experiencing for tracking.
                </DialogDescription>
              </DialogHeader>
              <AddSymptomForm onClose={() => setIsAddSymptomDialogOpen(false)} onAdd={handleAddSymptom} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Vitals</TabsTrigger>
          <TabsTrigger value="vitals">Records</TabsTrigger>
          <TabsTrigger value="symptoms">Symptoms</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Google Fit Integration Banner */}
          {!isGoogleFitConnected ? (
            <Card className="bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 border-blue-200/50 shadow-sm relative overflow-hidden">
              <div className="absolute right-0 top-0 opacity-10">
                <Watch className="w-32 h-32 -mt-8 -mr-8" />
              </div>
              <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/30">
                    <Activity className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-blue-900 text-base sm:text-lg">Connect Smartwatch</h3>
                    <p className="text-sm text-blue-700/80 max-w-sm">Connect Google Fit or Apple Health to sync real-time heart rate and health data directly to your charts.</p>
                  </div>
                </div>
                <Button
                  onClick={handleConnectGoogleFit}
                  disabled={isSyncing}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-md rounded-xl transition-all"
                >
                  {isSyncing ? <RefreshCcw className="w-4 h-4 mr-2 animate-spin" /> : <Smartphone className="w-4 h-4 mr-2" />}
                  {isSyncing ? "Initializing Auth..." : "Connect Google Fit"}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border-emerald-200/50 shadow-sm">
              <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  <div>
                    <h3 className="font-bold text-emerald-900">Google Fit Connected ✅</h3>
                    <p className="text-xs sm:text-sm text-emerald-700">Real-time data from your Google Fit account is syncing.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-700 border-none shrink-0 px-3 py-1">
                    {lastSyncTime ? `Synced at ${lastSyncTime}` : "Synced just now"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleResync}
                    disabled={isSyncing}
                    className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                  >
                    <RefreshCcw className={`w-4 h-4 mr-1 ${isSyncing ? 'animate-spin' : ''}`} />
                    Re-sync
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Latest Vitals */}
          <Card>
            <CardHeader>
              <CardTitle>Latest Vitals</CardTitle>
            </CardHeader>
            <CardContent>
              {vitals.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Activity className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="font-medium">No vitals data yet</p>
                  <p className="text-xs">Connect Google Fit or add vitals manually using the "Add Vital" button</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {vitals.map((vital) => {
                    const IconComponent = vital.icon;
                    const context = getVitalContext(vital.type);
                    return (
                      <div key={vital.id} className="flex flex-col p-4 border rounded-xl hover:shadow-md hover:border-blue-200 transition-all bg-white relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-blue-400 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center border border-slate-100">
                              <IconComponent className={`w-4 h-4 ${vital.color}`} />
                            </div>
                            <p className="font-semibold text-slate-800">{vital.type}</p>
                          </div>
                          {vital.source === "Google Fit" && (
                            <Badge variant="outline" className="text-[9px] bg-blue-50 text-blue-600 border-blue-200 px-1.5 py-0 rounded-full font-semibold">G-Fit</Badge>
                          )}
                        </div>

                        <div className="flex items-end gap-1 mb-1">
                          <p className="text-3xl font-black text-slate-900 tracking-tight">{vital.value}</p>
                          <p className="text-sm font-medium text-slate-500 mb-1">{vital.unit}</p>
                        </div>

                        {context && (
                          <div className="my-3 text-[11px] bg-slate-50/80 p-2.5 rounded-lg border border-slate-100 border-dashed space-y-1.5">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-medium">Normal Range:</span>
                              <span className="font-mono font-medium text-emerald-600">{context.normal}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-medium">Danger / Risk:</span>
                              <span className="font-mono font-medium text-red-500 bg-red-50 px-1 rounded">{context.risk}</span>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-100">
                          <Badge variant="outline" className={`${vital.color} border-slate-200 bg-white font-medium`}>
                            {vital.status}
                          </Badge>
                          <p className="text-xs font-medium text-slate-400">{vital.date} {vital.time && `• ${formatTime(vital.time)}`}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Blood Pressure Chart */}
            <Card className="border-slate-200/60 shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-500" />
                  Blood Pressure Trend
                  {isGoogleFitConnected && <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>}
                </CardTitle>
                <p className="text-xs text-slate-500">Normal range is shaded in green (<span className="text-emerald-500 font-medium">Excellent</span>) and yellow (<span className="text-amber-500 font-medium">Warning</span>).</p>
              </CardHeader>
              <CardContent>
                {bpEnhancedData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={bpEnhancedData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                      <YAxis domain={[60, 160]} tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} labelStyle={{ fontWeight: 'bold', color: '#0f172a' }} />
                      <ReferenceArea y1={60} y2={120} fill="#10b981" fillOpacity={0.06} />
                      <ReferenceArea y1={120} y2={130} fill="#f59e0b" fillOpacity={0.08} />
                      <ReferenceArea y1={130} y2={160} fill="#ef4444" fillOpacity={0.08} />
                      <Line type="monotone" dataKey="systolic" stroke="#ef4444" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 7 }} name="Systolic (High)" />
                      <Line type="monotone" dataKey="diastolic" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 7 }} name="Diastolic (Low)" />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                    <Activity className="w-10 h-10 mb-2 opacity-30" />
                    <p className="font-medium">No Blood Pressure Data</p>
                    <p className="text-xs">Use a BP monitor with Google Fit to see real data here</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Heart Rate Chart (when connected) OR Steps Chart (when not connected) */}
            {isGoogleFitConnected ? (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Heart className="w-5 h-5 text-rose-500" />
                    Continuous Heart Rate
                    <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500">Real-time heart rate variation over the course of today.</p>
                </CardHeader>
                <CardContent>
                  {hrChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={hrChartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                        <XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                        <YAxis domain={['dataMin - 10', 'dataMax + 10']} tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} formatter={(value) => [`${value} bpm`, 'Heart Rate']} />
                        <ReferenceArea y1={60} y2={90} fill="#10b981" fillOpacity={0.05} />
                        <ReferenceArea y1={90} y2={130} fill="#f59e0b" fillOpacity={0.05} />
                        <Line type="monotone" dataKey="hr" stroke="#f43f5e" strokeWidth={3} dot={{ r: 3, fill: '#f43f5e' }} activeDot={{ r: 6 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                      <Heart className="w-10 h-10 mb-2 opacity-30" />
                      <p className="font-medium">No Heart Rate Data</p>
                      <p className="text-xs">Wear a smartwatch with Google Fit to track heart rate</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-500" />
                    Steps & Running Progress
                  </CardTitle>
                  <p className="text-xs text-slate-500">Connect Google Fit for real data.</p>
                </CardHeader>
                <CardContent>
                  {stepsChartFinal.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={stepsChartFinal}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                        <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(value) => [`${value} steps`, 'Activity']} cursor={{ fill: '#f1f5f9' }} />
                        <Bar dataKey="steps" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                      <Zap className="w-10 h-10 mb-2 opacity-30" />
                      <p className="font-medium">No Steps Data</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Steps & Running Chart (when connected) */}
            {isGoogleFitConnected && (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-500" />
                    Steps & Running
                    <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500">Daily step count from your phone/watch.</p>
                </CardHeader>
                <CardContent>
                  {stepsChartFinal.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={stepsChartFinal}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                        <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(value) => [`${value} steps`, 'Activity']} cursor={{ fill: '#f1f5f9' }} />
                        <Bar dataKey="steps" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                      <Zap className="w-10 h-10 mb-2 opacity-30" />
                      <p className="font-medium">No Steps Data</p>
                      <p className="text-xs">Walk with your phone to start tracking!</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Sleep Duration Chart (when connected) */}
            {isGoogleFitConnected && (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Moon className="w-5 h-5 text-indigo-500" />
                    Sleep Duration
                    <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500">Total sleep hours recovered overnight.</p>
                </CardHeader>
                <CardContent>
                  {sleepChartFinal.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={sleepChartFinal}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                        <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                        <YAxis domain={['dataMin - 2', 'dataMax + 2']} tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(value, name, props) => [`${value} hrs (${props.payload.quality})`, 'Sleep']} cursor={{ fill: '#f1f5f9' }} />
                        <Bar dataKey="hours" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
                      <Moon className="w-10 h-10 mb-2 opacity-30" />
                      <p className="font-medium">No Sleep Data</p>
                      <p className="text-xs">Use a sleep tracker app with Google Fit to see data</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Calories Chart (when connected & data available) */}
            {isGoogleFitConnected && caloriesChartFinal.length > 0 && (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Flame className="w-5 h-5 text-orange-500" />
                    Calories Burned
                    <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500">Daily calories burned from activities.</p>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={caloriesChartFinal}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(value) => [`${value} kcal`, 'Calories']} cursor={{ fill: '#f1f5f9' }} />
                      <Bar dataKey="calories" fill="#f97316" radius={[4, 4, 0, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Distance Chart (when connected & data available) */}
            {isGoogleFitConnected && distanceChartFinal.length > 0 && (
              <Card className="border-slate-200/60 shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-cyan-500" />
                    Distance Covered
                    <Badge variant="outline" className="ml-2 bg-emerald-50 text-emerald-600 border-emerald-200 text-[10px] uppercase">Real Data</Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500">Daily walking/running distance.</p>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={distanceChartFinal}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(value) => [`${value} km`, 'Distance']} cursor={{ fill: '#f1f5f9' }} />
                      <Bar dataKey="km" fill="#06b6d4" radius={[4, 4, 0, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="vitals" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Blood Pressure History</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={bpChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="systolic" stroke="#dc2626" strokeWidth={2} name="Systolic" />
                    <Line type="monotone" dataKey="diastolic" stroke="#2563eb" strokeWidth={2} name="Diastolic" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Steps History</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={stepsChartFinal}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="steps" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card className="border-blue-200/40 shadow-lg shadow-blue-500/5">
            <CardHeader className="bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
              <CardTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xl font-bold text-slate-800">15-Day Medical & Vitals Record</span>
                <Badge variant="outline" className="w-fit bg-blue-50 text-blue-700 border-blue-200">History Log</Badge>
              </CardTitle>
              <p className="text-sm text-slate-500 mt-1">
                Here is your detailed 15-day history comparing your actual vitals against the standard normal and danger ranges.
              </p>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {historyVitals.map((vital) => {
                  const IconComponent = vital.icon;
                  const context = getVitalContext(vital.type);
                  return (
                    <div key={vital.id} className="flex flex-col lg:flex-row lg:items-center justify-between p-4 border border-slate-200/80 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-blue-300 transition-all gap-4 group relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-200 group-hover:bg-blue-400 transition-colors"></div>

                      {/* Left: Vital Info */}
                      <div className="flex items-center gap-4 pl-3">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-slate-50 border border-slate-100 shadow-inner">
                          <IconComponent className={`w-6 h-6 ${vital.color}`} />
                        </div>
                        <div>
                          <p className="font-bold text-lg text-slate-800">{vital.type}</p>
                          <p className="text-sm text-slate-500 font-medium">{vital.date} {vital.time ? `at ${formatTime(vital.time)}` : ''}</p>
                        </div>
                      </div>

                      {/* Middle: Normal vs Risk Range Context */}
                      <div className="flex-1 max-w-2xl text-xs bg-slate-50 rounded-xl p-3 border border-slate-200 border-dashed">
                        {context ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-around gap-3">
                            <div className="flex flex-col items-center flex-1">
                              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] mb-1">Target / Normal</span>
                              <span className="font-mono font-bold text-emerald-600 text-sm">{context.normal}</span>
                            </div>
                            <div className="hidden sm:block w-px h-8 bg-slate-200"></div>
                            <div className="flex flex-col items-center flex-1">
                              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] mb-1">Danger / Low / Risk</span>
                              <span className="font-mono font-bold text-red-500 text-sm bg-red-50 px-2 rounded">{context.risk}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center text-slate-400 italic py-2">Standard health range thresholds not specified.</div>
                        )}
                      </div>

                      {/* Right: Actual Value & Status */}
                      <div className="text-right flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-center w-full lg:w-40 mt-2 lg:mt-0 pt-3 lg:pt-0 border-t lg:border-0 border-slate-100">
                        <div className="flex items-baseline gap-1.5">
                          <p className="font-black text-2xl text-slate-900">{vital.value}</p>
                          <span className="text-sm font-semibold text-slate-500">{vital.unit}</span>
                        </div>
                        <Badge variant="outline" className={`${vital.color} mt-1.5 border-slate-200 bg-slate-50 shadow-sm font-bold uppercase tracking-wider text-[10px] px-2.5 py-0.5`}>
                          {vital.status}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
                {historyVitals.length === 0 && (
                  <div className="text-center py-10">
                    <Activity className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium text-lg">No records found for the past 15 days.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="symptoms" className="space-y-6">
          {symptoms.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center">
                  <CloudOff className="w-8 h-8 text-purple-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">No Symptoms Logged Yet</h3>
                <p className="text-slate-500 max-w-md mx-auto mb-6">
                  Symptoms are <strong>not automatically detected</strong> — you need to manually log them using the <strong>"Log Symptom"</strong> button above whenever you experience any health issue like headache, fatigue, fever, etc.
                </p>
                <Button onClick={() => setIsAddSymptomDialogOpen(true)} className="gap-2">
                  <Plus className="w-4 h-4" />
                  Log Your First Symptom
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Symptom Frequency</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={symptomFrequency}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="symptom" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Symptom Log</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {symptoms.map((symptom) => (
                      <div key={symptom.id} className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{symptom.symptom}</h4>
                            <Badge className={getSeverityColor(symptom.severity)}>
                              {symptom.severity}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{symptom.date}</p>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">Duration: {symptom.duration}</p>
                        <p className="text-sm mb-2">{symptom.notes}</p>
                        {symptom.triggers && symptom.triggers.length > 0 && (
                          <div>
                            <p className="text-sm text-muted-foreground mb-1">Possible triggers:</p>
                            <div className="flex flex-wrap gap-1">
                              {symptom.triggers.map((trigger: string, index: number) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {trigger}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="reports" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Health Reports</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg hover:border-blue-300 transition-colors">
                  <div>
                    <h4 className="font-medium">Monthly Health Summary</h4>
                    <p className="text-sm text-muted-foreground">Comprehensive report with Smart Watch data</p>
                  </div>
                  <Button variant="outline" className="gap-2 shrink-0 border-blue-200 text-blue-700 hover:bg-blue-50" onClick={() => handleDownloadReport("Monthly health summary.pdf")}>
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg hover:border-emerald-300 transition-colors">
                  <div>
                    <h4 className="font-medium">Recent Lab Work</h4>
                    <p className="text-sm text-muted-foreground">Blood test results from your last hospital visit</p>
                  </div>
                  <Button variant="outline" className="gap-2 shrink-0 border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => handleViewReport("Blood Work Overview")}>
                    <Eye className="w-4 h-4" />
                    <span className="hidden sm:inline">View</span>
                  </Button>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg hover:border-amber-300 transition-colors">
                  <div>
                    <h4 className="font-medium">Smartwatch Activity Report</h4>
                    <p className="text-sm text-muted-foreground">Detailed analysis of your steps, sleep, and heart patterns</p>
                  </div>
                  <Button variant="outline" className="gap-2 shrink-0 border-amber-200 text-amber-700 hover:bg-amber-50" onClick={() => handleDownloadReport("Smartwatch Data Export.csv")}>
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div >
  );
}

function AddVitalForm({ onClose, onAdd }: { onClose: () => void, onAdd: (data: any) => void }) {
  const [formData, setFormData] = useState({
    type: "",
    value: "",
    unit: "",
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString('en-GB', { hour12: false }).slice(0, 5),
    notes: ""
  });

  const vitalTypes = [
    { name: "Blood Pressure", unit: "mmHg" },
    { name: "Heart Rate", unit: "bpm" },
    { name: "Body Temperature", unit: "°F" },
    { name: "Weight", unit: "kg" },
    { name: "Blood Sugar", unit: "mg/dL" },
    { name: "Oxygen Saturation", unit: "%" }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type || !formData.value) {
      toast.error("Please fill in required fields");
      return;
    }
    onAdd(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="type">Vital Type *</Label>
        <Select
          value={formData.type}
          onValueChange={(value) => {
            const vital = vitalTypes.find(v => v.name === value);
            setFormData(prev => ({
              ...prev,
              type: value,
              unit: vital?.unit || ""
            }));
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select vital type" />
          </SelectTrigger>
          <SelectContent>
            {vitalTypes.map(vital => (
              <SelectItem key={vital.name} value={vital.name}>{vital.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="value">Value *</Label>
          <Input
            id="value"
            value={formData.value}
            onChange={(e) => setFormData(prev => ({ ...prev, value: e.target.value }))}
            placeholder="e.g., 120/80"
          />
        </div>
        <div>
          <Label htmlFor="unit">Unit</Label>
          <Input
            id="unit"
            value={formData.unit}
            onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
            placeholder="e.g., mmHg"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="date">Date</Label>
          <Input
            id="date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="time">Time</Label>
          <Input
            id="time"
            type="time"
            value={formData.time}
            onChange={(e) => setFormData(prev => ({ ...prev, time: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="notes">Notes (Optional)</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
          placeholder="Any additional notes..."
          rows={3}
        />
      </div>

      <div className="flex justify-end space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          Add Vital
        </Button>
      </div>
    </form>
  );
}

function AddSymptomForm({ onClose, onAdd }: { onClose: () => void, onAdd: (data: any) => void }) {
  const [formData, setFormData] = useState({
    symptom: "",
    severity: "",
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString('en-GB', { hour12: false }).slice(0, 5),
    duration: "",
    triggers: "",
    notes: ""
  });

  const commonSymptoms = [
    "Headache", "Fatigue", "Nausea", "Dizziness", "Fever", "Cough",
    "Sore throat", "Muscle pain", "Joint pain", "Shortness of breath"
  ];

  const severityLevels = ["Mild", "Moderate", "Severe"];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.symptom || !formData.severity) {
      toast.error("Please fill in required fields");
      return;
    }
    onAdd({
      ...formData,
      triggers: formData.triggers.split(',').map(t => t.trim()).filter(Boolean)
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="symptom">Symptom *</Label>
        <Select value={formData.symptom} onValueChange={(value) => setFormData(prev => ({ ...prev, symptom: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select or type symptom" />
          </SelectTrigger>
          <SelectContent>
            {commonSymptoms.map(symptom => (
              <SelectItem key={symptom} value={symptom}>{symptom}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="severity">Severity *</Label>
        <Select value={formData.severity} onValueChange={(value) => setFormData(prev => ({ ...prev, severity: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select severity" />
          </SelectTrigger>
          <SelectContent>
            {severityLevels.map(level => (
              <SelectItem key={level} value={level}>{level}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="date">Date</Label>
          <Input
            id="date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="time">Time</Label>
          <Input
            id="time"
            type="time"
            value={formData.time}
            onChange={(e) => setFormData(prev => ({ ...prev, time: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="duration">Duration</Label>
        <Input
          id="duration"
          value={formData.duration}
          onChange={(e) => setFormData(prev => ({ ...prev, duration: e.target.value }))}
          placeholder="e.g., 2 hours, all day"
        />
      </div>

      <div>
        <Label htmlFor="triggers">Possible Triggers</Label>
        <Input
          id="triggers"
          value={formData.triggers}
          onChange={(e) => setFormData(prev => ({ ...prev, triggers: e.target.value }))}
          placeholder="e.g., stress, food, weather"
        />
      </div>

      <div>
        <Label htmlFor="notes">Additional Notes</Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
          placeholder="Describe the symptom in more detail..."
          rows={3}
        />
      </div>

      <div className="flex justify-end space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          Log Symptom
        </Button>
      </div>
    </form>
  );
}