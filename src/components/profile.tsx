import { useState, useEffect } from "react";
import { User, Bell, Shield, Settings, Camera, Edit, Save, X, MapPin, Activity, Weight, Ruler, CheckCircle2, RefreshCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Switch } from "./ui/switch";
import { Separator } from "./ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { toast } from "sonner";
import { GOOGLE_FIT_CLIENT_ID, GOOGLE_FIT_SCOPES } from "../utils/googleFit";
import { projectId } from "../utils/supabase/info";
import { supabase } from "../utils/supabase/client";

const STORAGE_KEY = "medibell-profile-data";

const defaultProfile = {
  name: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  bloodType: "",
  allergies: "",
  emergencyContact: "",
  medicalConditions: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  height: "",
  weight: "",
  avatar: ""
};

export function Profile() {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState(defaultProfile);
  const [googleFitConnected, setGoogleFitConnected] = useState(false);
  const [isSyncingFit, setIsSyncingFit] = useState(false);

  const [notifications, setNotifications] = useState({
    medicineReminders: true,
    appointmentReminders: true,
    familyUpdates: true,
    healthTips: false,
    emergencyAlerts: true,
    weeklyReports: true
  });

  const [privacy, setPrivacy] = useState({
    shareDataWithFamily: true,
    shareDataWithDoctors: true,
    allowHealthInsights: true,
    allowDataExport: true,
    twoFactorAuth: false
  });

  // Load saved profile on mount
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const userId = localStorage.getItem("medibell-user") || "default-user";
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', userId)
          .single();

        if (data) {
          setProfile(data);
        } else {
          // fallback to localStorage if nothing in DB yet
          const saved = localStorage.getItem(STORAGE_KEY);
          if (saved) {
            try { setProfile(JSON.parse(saved)); } catch { }
          }
        }
      } catch (err) {
        console.error("Error fetching profile from DB:", err);
      }
    };
    fetchProfile();

    // Check if Google Fit was connected
    if (localStorage.getItem("gfit-connected") === "true") {
      setGoogleFitConnected(true);
    }
  }, []);

  const handleSaveProfile = async () => {
    const userId = localStorage.getItem("medibell-user") || "default-user";
    // Also save locally as a backup for instant load
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem("medibell-user-name", profile.name);
    window.dispatchEvent(new Event("userNameUpdated"));

    // Save to Supabase
    try {
      const profileToSave = { ...profile, user_id: userId };
      const { error } = await supabase
        .from('profiles')
        .upsert([profileToSave], { onConflict: 'user_id' });

      if (error) throw error;
      
      setIsEditing(false);
      toast.success("Profile saved securely to database! ✅");
    } catch (err) {
      console.error("Failed saving to DB:", err);
      toast.error("Saved locally. Could not sync with database. (Missing tables?)");
      setIsEditing(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return "U";
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // Connect Google Fit and auto-fill profile
  const handleConnectGoogleFit = () => {
    setIsSyncingFit(true);

    const redirectUri = window.location.origin;
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(GOOGLE_FIT_CLIENT_ID)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=token` +
      `&scope=${encodeURIComponent(GOOGLE_FIT_SCOPES + " https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email")}` +
      `&include_granted_scopes=true` +
      `&prompt=consent`;

    const popup = window.open(authUrl, "Google Fit Profile", "width=500,height=600,left=200,top=100");

    const checkPopup = setInterval(() => {
      try {
        if (!popup || popup.closed) {
          clearInterval(checkPopup);
          setIsSyncingFit(false);
          return;
        }
        if (popup.location.origin === window.location.origin) {
          const hash = popup.location.hash;
          popup.close();
          clearInterval(checkPopup);

          if (hash.includes("access_token")) {
            const params = new URLSearchParams(hash.substring(1));
            const accessToken = params.get("access_token");
            if (accessToken) {
              autoFillFromGoogle(accessToken);
            } else {
              toast.error("Could not get access token");
              setIsSyncingFit(false);
            }
          } else {
            toast.error("Login cancelled");
            setIsSyncingFit(false);
          }
        }
      } catch {
        // Cross-origin - wait
      }
    }, 500);
  };

  // Auto-fill profile using Google account info
  const autoFillFromGoogle = async (accessToken: string) => {
    toast.loading("Fetching your Google profile...", { id: "gfit-profile" });
    try {
      // Get Google user info (name, email, photo)
      const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const userInfo = await userRes.json();

      // Get weight from Google Fit
      const fitRes = await fetch("https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          aggregateBy: [{ dataTypeName: "com.google.weight" }],
          bucketByTime: { durationMillis: 86400000 * 365 },
          startTimeMillis: (Date.now() - 365 * 24 * 60 * 60 * 1000).toString(),
          endTimeMillis: Date.now().toString()
        })
      });
      const fitData = await fitRes.json();

      // Get height from Google Fit
      const heightRes = await fetch("https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          aggregateBy: [{ dataTypeName: "com.google.height" }],
          bucketByTime: { durationMillis: 86400000 * 365 },
          startTimeMillis: (Date.now() - 365 * 24 * 60 * 60 * 1000).toString(),
          endTimeMillis: Date.now().toString()
        })
      });
      const heightData = await heightRes.json();

      // Extract values
      let weight = "";
      let height = "";

      if (fitData.bucket) {
        for (const b of fitData.bucket) {
          if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
            weight = Math.round(b.dataset[0].point[0].value[0].fpVal * 10) / 10 + " kg";
          }
        }
      }

      if (heightData.bucket) {
        for (const b of heightData.bucket) {
          if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
            height = (b.dataset[0].point[0].value[0].fpVal * 100).toFixed(0) + " cm";
          }
        }
      }

      // Update profile with Google data (only fill empty fields)
      setProfile(prev => ({
        ...prev,
        name: prev.name || userInfo.name || "",
        email: prev.email || userInfo.email || "",
        avatar: prev.avatar || userInfo.picture || "",
        weight: prev.weight || weight,
        height: prev.height || height,
      }));

      localStorage.setItem("gfit-connected", "true");
      setGoogleFitConnected(true);
      setIsEditing(true); // Open edit mode to fill remaining fields

      const filledFields = [
        userInfo.name && "Name",
        userInfo.email && "Email",
        userInfo.picture && "Photo",
        weight && "Weight",
        height && "Height"
      ].filter(Boolean);

      toast.success(
        `Google auto-filled: ${filledFields.join(", ")}. Please fill remaining fields and save! 🎉`,
        { id: "gfit-profile", duration: 5000 }
      );
    } catch (error) {
      console.error("Error fetching Google profile:", error);
      toast.error("Failed to fetch Google data", { id: "gfit-profile" });
    } finally {
      setIsSyncingFit(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1>Profile & Settings</h1>
          <p className="text-muted-foreground">Manage your personal information and preferences</p>
        </div>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">

          {/* Google Fit Connect Banner */}
          <Card className={`border-2 ${googleFitConnected ? "border-emerald-200 bg-emerald-50/50" : "border-blue-200 bg-blue-50/50"}`}>
            <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {googleFitConnected ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                ) : (
                  <Activity className="w-8 h-8 text-blue-600" />
                )}
                <div>
                  <p className="font-bold text-base">
                    {googleFitConnected ? "Google Fit Connected ✅" : "Connect Google Fit"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {googleFitConnected
                      ? "Your profile was auto-filled. Fill remaining fields manually & save."
                      : "Auto-fill your Name, Email, Photo, Weight & Height from Google. Fields not in Google Fit (address, blood type, etc.) fill manually."}
                  </p>
                </div>
              </div>
              <Button
                onClick={handleConnectGoogleFit}
                disabled={isSyncingFit}
                className={`shrink-0 gap-2 ${googleFitConnected ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"}`}
              >
                <RefreshCcw className={`w-4 h-4 ${isSyncingFit ? "animate-spin" : ""}`} />
                {googleFitConnected ? "Re-sync from Google" : "Connect & Auto-fill"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Personal Information
                </CardTitle>
                {!isEditing ? (
                  <Button variant="outline" onClick={() => setIsEditing(true)} className="gap-2">
                    <Edit className="w-4 h-4" />
                    Edit Profile
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setIsEditing(false)} className="gap-2">
                      <X className="w-4 h-4" />
                      Cancel
                    </Button>
                    <Button onClick={handleSaveProfile} className="gap-2">
                      <Save className="w-4 h-4" />
                      Save Changes
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Avatar Section */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  <Avatar className="w-24 h-24">
                    {profile.avatar ? (
                      <AvatarImage src={profile.avatar} alt={profile.name} />
                    ) : (
                      <AvatarFallback className="text-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white">
                        {getInitials(profile.name)}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  {isEditing && (
                    <Button size="sm" className="absolute -bottom-2 -right-2 rounded-full p-2" variant="secondary">
                      <Camera className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-semibold">{profile.name || "Your Name"}</h3>
                  <p className="text-muted-foreground">{profile.email || "your@email.com"}</p>
                  {googleFitConnected && (
                    <Badge className="mt-1 bg-emerald-100 text-emerald-700 border-none text-xs">
                      Google Fit Synced
                    </Badge>
                  )}
                </div>
              </div>

              <Separator />

              {/* Personal Details */}
              <div>
                <h4 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-4">Personal Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Full Name *</Label>
                    <Input
                      id="name"
                      placeholder="Enter your full name"
                      value={profile.name}
                      onChange={(e) => setProfile(prev => ({ ...prev, name: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email Address *</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="your@email.com"
                      value={profile.email}
                      onChange={(e) => setProfile(prev => ({ ...prev, email: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      placeholder="+91 98765 43210"
                      value={profile.phone}
                      onChange={(e) => setProfile(prev => ({ ...prev, phone: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dob">Date of Birth</Label>
                    <Input
                      id="dob"
                      type="date"
                      value={profile.dateOfBirth}
                      onChange={(e) => setProfile(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={profile.gender}
                      onValueChange={(value) => setProfile(prev => ({ ...prev, gender: value }))}
                      disabled={!isEditing}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="bloodType">Blood Type</Label>
                    <Select
                      value={profile.bloodType}
                      onValueChange={(value) => setProfile(prev => ({ ...prev, bloodType: value }))}
                      disabled={!isEditing}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select blood type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A-">A-</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B-">B-</SelectItem>
                        <SelectItem value="AB+">AB+</SelectItem>
                        <SelectItem value="AB-">AB-</SelectItem>
                        <SelectItem value="O+">O+</SelectItem>
                        <SelectItem value="O-">O-</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Body Measurements — from Google Fit or manual */}
              <div>
                <h4 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Body Measurements</h4>
                <p className="text-xs text-muted-foreground mb-4">
                  {googleFitConnected ? "Auto-filled from Google Fit. You can edit manually." : "Connect Google Fit to auto-fill, or enter manually."}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="flex items-center gap-1"><Weight className="w-3 h-3" /> Weight</Label>
                    <Input
                      placeholder="e.g. 73.5 kg"
                      value={profile.weight}
                      onChange={(e) => setProfile(prev => ({ ...prev, weight: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1"><Ruler className="w-3 h-3" /> Height</Label>
                    <Input
                      placeholder="e.g. 172 cm"
                      value={profile.height}
                      onChange={(e) => setProfile(prev => ({ ...prev, height: e.target.value }))}
                      disabled={!isEditing}
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* Address — not from Google Fit, user fills manually */}
              <div>
                <h4 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                  <MapPin className="w-4 h-4" /> Address
                </h4>
                <p className="text-xs text-muted-foreground mb-4">Google Fit does not have this — please fill manually.</p>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="address">Street Address</Label>
                    <Textarea
                      id="address"
                      placeholder="House No., Street, Colony..."
                      value={profile.address}
                      onChange={(e) => setProfile(prev => ({ ...prev, address: e.target.value }))}
                      disabled={!isEditing}
                      rows={2}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <Label htmlFor="city">City</Label>
                      <Input
                        id="city"
                        placeholder="e.g. Delhi"
                        value={profile.city}
                        onChange={(e) => setProfile(prev => ({ ...prev, city: e.target.value }))}
                        disabled={!isEditing}
                      />
                    </div>
                    <div>
                      <Label htmlFor="state">State</Label>
                      <Input
                        id="state"
                        placeholder="e.g. UP"
                        value={profile.state}
                        onChange={(e) => setProfile(prev => ({ ...prev, state: e.target.value }))}
                        disabled={!isEditing}
                      />
                    </div>
                    <div>
                      <Label htmlFor="pinCode">PIN Code</Label>
                      <Input
                        id="pinCode"
                        placeholder="e.g. 110001"
                        value={profile.pinCode}
                        onChange={(e) => setProfile(prev => ({ ...prev, pinCode: e.target.value }))}
                        disabled={!isEditing}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Medical Information */}
              <div>
                <h4 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-4">Medical Information</h4>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <Label htmlFor="allergies">Allergies</Label>
                    <Textarea
                      id="allergies"
                      value={profile.allergies}
                      onChange={(e) => setProfile(prev => ({ ...prev, allergies: e.target.value }))}
                      disabled={!isEditing}
                      placeholder="e.g. Penicillin, Shellfish, Pollen..."
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label htmlFor="conditions">Medical Conditions</Label>
                    <Textarea
                      id="conditions"
                      value={profile.medicalConditions}
                      onChange={(e) => setProfile(prev => ({ ...prev, medicalConditions: e.target.value }))}
                      disabled={!isEditing}
                      placeholder="e.g. Hypertension, Diabetes Type 2..."
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label htmlFor="emergency">Emergency Contact</Label>
                    <Input
                      id="emergency"
                      value={profile.emergencyContact}
                      onChange={(e) => setProfile(prev => ({ ...prev, emergencyContact: e.target.value }))}
                      disabled={!isEditing}
                      placeholder="Name and phone number"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {[
                  { key: "medicineReminders", label: "Medicine Reminders", desc: "Get notified when it's time to take your medicines" },
                  { key: "appointmentReminders", label: "Appointment Reminders", desc: "Reminders for upcoming doctor appointments" },
                  { key: "familyUpdates", label: "Family Updates", desc: "Notifications about family members' health activities" },
                  { key: "healthTips", label: "Health Tips", desc: "Weekly health tips and wellness advice" },
                  { key: "emergencyAlerts", label: "Emergency Alerts", desc: "Critical health alerts and emergency notifications" },
                  { key: "weeklyReports", label: "Weekly Reports", desc: "Summary of your health data and adherence" },
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{item.label}</p>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      checked={notifications[item.key as keyof typeof notifications]}
                      onCheckedChange={(checked) => setNotifications(prev => ({ ...prev, [item.key]: checked }))}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Privacy & Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {[
                  { key: "shareDataWithFamily", label: "Share Data with Family", desc: "Allow family members to view your health data" },
                  { key: "shareDataWithDoctors", label: "Share Data with Doctors", desc: "Allow healthcare providers to access your data" },
                  { key: "allowHealthInsights", label: "Health Insights", desc: "Use data to provide personalized health insights" },
                  { key: "allowDataExport", label: "Data Export", desc: "Allow exporting your health data" },
                  { key: "twoFactorAuth", label: "Two-Factor Authentication", desc: "Add an extra layer of security to your account" },
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{item.label}</p>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      checked={privacy[item.key as keyof typeof privacy]}
                      onCheckedChange={(checked) => setPrivacy(prev => ({ ...prev, [item.key]: checked }))}
                    />
                  </div>
                ))}
              </div>
              <Separator />
              <div className="space-y-4">
                <h4 className="font-medium">Data Management</h4>
                <div className="space-y-2">
                  <Button variant="outline" className="w-full">Download My Data</Button>
                  <Button variant="outline" className="w-full text-red-600 border-red-200 hover:bg-red-50">Delete My Account</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Account Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Change Password</h4>
                  <div className="space-y-2">
                    <div><Label htmlFor="currentPassword">Current Password</Label><Input id="currentPassword" type="password" /></div>
                    <div><Label htmlFor="newPassword">New Password</Label><Input id="newPassword" type="password" /></div>
                    <div><Label htmlFor="confirmPassword">Confirm New Password</Label><Input id="confirmPassword" type="password" /></div>
                    <Button>Update Password</Button>
                  </div>
                </div>
                <Separator />
                <div>
                  <h4 className="font-medium mb-2">App Preferences</h4>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="language">Language</Label>
                      <Select defaultValue="en">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="hi">Hindi</SelectItem>
                          <SelectItem value="es">Spanish</SelectItem>
                          <SelectItem value="fr">French</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="timezone">Timezone</Label>
                      <Select defaultValue="ist">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ist">India Standard Time (IST)</SelectItem>
                          <SelectItem value="pst">Pacific Standard Time</SelectItem>
                          <SelectItem value="est">Eastern Standard Time</SelectItem>
                          <SelectItem value="gmt">Greenwich Mean Time</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <Separator />
                <div>
                  <h4 className="font-medium mb-2">Subscription</h4>
                  <div className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Premium Plan</p>
                        <p className="text-sm text-muted-foreground">Access to all features including Google Fit sync</p>
                      </div>
                      <Button variant="outline">Manage</Button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}