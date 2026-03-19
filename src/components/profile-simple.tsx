import { useState, useEffect } from "react";
import { User, Bell, Shield, Edit, Save, X, Clock, Camera } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Switch } from "./ui/switch";
import { Separator } from "./ui/separator";
import { toast } from "sonner";
import { getTimeFormat, setTimeFormat } from "../utils/time-utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { projectId } from "../utils/supabase/info";
import { supabase } from "../utils/supabase/client";

export function ProfileSimple() {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    bloodGroup: "",
    height: "",
    weight: "",
    allergies: "",
    avatar: "",
    notifications: {
      medicineReminders: true,
      familyUpdates: true,
      healthTips: false,
      emailNotifications: true
    },
    timeFormat: "12h" as "12h" | "24h"
  });

  const [isLoading, setIsLoading] = useState(true);
  const [medCount, setMedCount] = useState(0);
  const userId = localStorage.getItem("medibell-user") || "guest";

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (data) {
        const fetchedProfile = data;
        setProfile({
          ...fetchedProfile,
          notifications: fetchedProfile.notifications || {
            medicineReminders: true,
            familyUpdates: true,
            healthTips: false,
            emailNotifications: true
          },
          avatar: fetchedProfile.avatar || "",
          timeFormat: (fetchedProfile.timeFormat || getTimeFormat()) as "12h" | "24h"
        });
        localStorage.setItem('medibell-user-name', fetchedProfile.name || 'User');
      } else {
        // No profile found, initialize with minimal info
        const savedName = localStorage.getItem('medibell-user-name') || 'User';
        setProfile(prev => ({ ...prev, name: savedName, email: userId !== 'guest' ? userId : "" }));
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const { data, error } = await supabase
        .from('medicines')
        .select('id')
        .eq('user_id', userId);

      setMedCount(data?.length || 0);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchProfile();
    fetchStats();
  }, [userId]);

  const getInitials = (name: string) => {
    if (!name) return "U";
    const names = name.trim().split(" ");
    if (names.length === 1) return names[0].charAt(0).toUpperCase();
    return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setProfile({ ...profile, avatar: event.target?.result as string });
        toast.success("Photo uploaded! Click save to keep it.");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    try {
      toast.loading("Saving profile...", { id: "save-profile" });
      const profileToSave = { ...profile, user_id: userId };
      
      const { error } = await supabase
        .from('profiles')
        .upsert(profileToSave, { onConflict: 'user_id' });

      if (error) throw error;
      
      localStorage.setItem('medibell-user-name', profile.name);
      setIsEditing(false);
      toast.success("Profile updated in Cloud! ☁️", { id: "save-profile" });
      window.dispatchEvent(new Event('userNameUpdated'));
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Network error. (Missing tables locally?)", { id: "save-profile" });
    }
  };

  if (isLoading) return <div className="p-6 text-center">Loading profile...</div>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-600 to-red-600 bg-clip-text text-transparent">Profile Settings</h1>
        {!isEditing ? (
          <Button onClick={() => setIsEditing(true)} className="bg-gradient-to-r from-amber-600 to-orange-600 text-white"><Edit className="w-4 h-4 mr-2" />Edit</Button>
        ) : (
          <div className="flex gap-2">
            <Button onClick={handleSave} className="bg-emerald-600 text-white"><Save className="w-4 h-4 mr-2" />Save</Button>
            <Button onClick={() => setIsEditing(false)} variant="outline">Cancel</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-white/70 backdrop-blur-xl border border-white/30 text-center p-6">
          <div className="relative inline-block mx-auto mb-4">
            <Avatar className="w-32 h-32 mx-auto bg-gradient-to-br from-amber-500 to-orange-500 shadow-xl">
              {profile.avatar && <AvatarImage src={profile.avatar} />}
              <AvatarFallback className="text-white text-4xl font-bold">{getInitials(profile.name)}</AvatarFallback>
            </Avatar>
            {isEditing && (
              <label className="absolute bottom-0 right-0 bg-white p-2 rounded-full shadow-lg cursor-pointer"><Camera className="w-5 h-5 text-amber-600" /><input type="file" className="hidden" onChange={handleImageUpload} /></label>
            )}
          </div>
          <h3 className="font-bold text-xl">{profile.name || "User"}</h3>
          <p className="text-sm text-slate-600">{profile.email}</p>
          <div className="mt-6 pt-6 border-t border-slate-100 flex justify-around">
            <div><p className="text-2xl font-bold text-blue-700">{medCount}</p><p className="text-xs text-slate-500">Meds</p></div>
            <div><p className="text-2xl font-bold text-emerald-700">100%</p><p className="text-xs text-slate-500">Perfect</p></div>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="flex items-center gap-2 font-bold"><User className="w-5 h-5 text-amber-600" />Personal Info</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><Label>Full Name</Label><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} disabled={!isEditing} /></div>
              <div><Label>Email</Label><Input value={profile.email} disabled className="bg-slate-50" /></div>
              <div><Label>Phone</Label><Input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} disabled={!isEditing} /></div>
              <div><Label>Date of Birth</Label><Input type="date" value={profile.dateOfBirth} onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })} disabled={!isEditing} /></div>
            </div>
          </Card>

            <Card className="p-6 space-y-4">
              <h3 className="flex items-center gap-2 font-bold"><Shield className="w-5 h-5 text-emerald-600" />Health Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><Label>Blood Group</Label><Input value={profile.bloodGroup} onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })} disabled={!isEditing} /></div>
                <div><Label>Height</Label><Input value={profile.height} onChange={(e) => setProfile({ ...profile, height: e.target.value })} disabled={!isEditing} /></div>
                <div><Label>Weight</Label><Input value={profile.weight} onChange={(e) => setProfile({ ...profile, weight: e.target.value })} disabled={!isEditing} /></div>
              </div>
            </Card>

            <Card className="p-6 space-y-4">
              <h3 className="flex items-center gap-2 font-bold"><Clock className="w-5 h-5 text-blue-600" />App Preferences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Time Format</Label>
                  <Select 
                    value={profile.timeFormat} 
                    onValueChange={(v: "12h" | "24h") => {
                      setProfile({ ...profile, timeFormat: v });
                      setTimeFormat(v);
                    }} 
                    disabled={!isEditing}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12h">12-Hour (AM/PM)</SelectItem>
                      <SelectItem value="24h">24-Hour (Military)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </Card>
        </div>
      </div>
    </div>
  );
}
