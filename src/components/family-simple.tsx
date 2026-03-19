import { useState, useEffect } from "react";
import { Plus, Search, Clock, Pill, Heart, Users, Trash2, Droplets, ShieldAlert, ClipboardList, PhoneCall } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Progress } from "./ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { toast } from "sonner";
import { projectId } from "../utils/supabase/info";
import { supabase } from "../utils/supabase/client";

interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  age: number;
  medicines: number;
  healthScore: number;
  upcomingMeds: number;
  avatar: string;
  color: string;
  email?: string;
  phone?: string;
  bloodGroup?: string;
  allergies?: string;
  conditions?: string;
  emergencyContact?: string;
}

export function FamilySimple() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const userId = localStorage.getItem("medibell-user") || "default-user";

  const fetchFamily = async () => {
    try {
      const { data, error } = await supabase
        .from('family')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;
      setFamilyMembers(data || []);
    } catch (error) {
      console.error("Error fetching family:", error);
      setFamilyMembers([]);
      toast.error("Cloud connection error (Are tables created?).");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFamily();
  }, [userId]);

  const handleAddMember = async (newMember: Partial<FamilyMember>) => {
    const t = toast.loading("Adding to Cloud...");
    try {
      const id = Date.now().toString();
      const colors = ["from-violet-500 to-purple-500", "from-blue-500 to-cyan-500", "from-pink-500 to-rose-500", "from-emerald-500 to-green-500"];
      const memberToSave = {
        ...newMember,
        id,
        user_id: userId,
        medicines: 0,
        healthScore: 100,
        upcomingMeds: 0,
        avatar: newMember.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || "U",
        color: colors[familyMembers.length % colors.length]
      };

      const { error } = await supabase
        .from('family')
        .insert([memberToSave]);

      if (error) throw error;

      toast.dismiss(t);
      toast.success("Added to Cloud! ☁️");
      setIsAddDialogOpen(false);
      fetchFamily();
    } catch (error) {
      toast.dismiss(t);
      console.error(error);
      toast.error("Cloud Error: Could not save member. (Missing tables in Supabase?)");
    }
  };

  const handleDeleteMember = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure? This will remove the member from Cloud.")) return;
    const t = toast.loading("Deleting from Cloud...");
    try {
      const { error } = await supabase
        .from('family')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (error) throw error;

      toast.dismiss(t);
      toast.success("Deleted from Cloud! 🗑️");
      fetchFamily();
    } catch (error) {
      toast.dismiss(t);
      toast.error("Cloud Error: Delete failed.");
    }
  };

  const filteredMembers = familyMembers.filter(member =>
    member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    member.relation.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) return <div className="p-6 text-center">Loading family...</div>;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-pink-600 to-violet-600 bg-clip-text text-transparent">Family Health</h1>
          <p className="text-slate-500 mt-1 flex items-center gap-1">Synced with Cloud <span className="text-emerald-500">●</span></p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)} className="bg-gradient-to-r from-pink-600 to-purple-600 text-white"><Plus className="w-4 h-4 mr-2" />Add Member</Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
        <Input placeholder="Search members by name or relation..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 h-11" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMembers.map((member) => (
          <Card key={member.id} onClick={() => setSelectedMember(member)} className="relative group overflow-hidden border-white/30 shadow-xl hover:shadow-2xl transition-all duration-300 cursor-pointer">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-4">
                <Avatar className={`w-14 h-14 bg-gradient-to-br ${member.color} shadow-lg shrink-0`}><AvatarFallback className="text-white font-bold">{member.avatar}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg truncate">{member.name}</CardTitle>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{member.relation}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={(e) => handleDeleteMember(member.id, e)} className="text-red-400 hover:text-red-600 hover:bg-red-50 -mr-2"><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2"><span className="text-xs text-slate-500">Health Score</span><span className="font-bold text-emerald-600">{member.healthScore}%</span></div>
                <Progress value={member.healthScore} className="h-1.5" />
              </div>
              <div className="flex gap-2">
                <StatBox label="Meds" value={member.medicines} color="blue" icon={<Pill className="w-3 h-3" />} />
                <StatBox label="Upcoming" value={member.upcomingMeds} color="amber" icon={<Clock className="w-3 h-3" />} />
              </div>
              {member.bloodGroup && (
                <div className="flex items-center gap-2 text-xs font-medium text-rose-600 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-100">
                  <Droplets className="w-3 h-3" /> Blood Group: {member.bloodGroup}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add Member Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="bg-white/95 backdrop-blur-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-xl">Add Family Member</DialogTitle></DialogHeader>
          <AddFamilyForm onClose={() => setIsAddDialogOpen(false)} onAdd={handleAddMember} />
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog open={!!selectedMember} onOpenChange={() => setSelectedMember(null)}>
        <DialogContent className="bg-white/95 backdrop-blur-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{selectedMember?.name}'s Medical Profile</DialogTitle></DialogHeader>
          {selectedMember && (
            <div className="space-y-6 py-4">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <Avatar className={`w-20 h-20 bg-gradient-to-br ${selectedMember.color}`}><AvatarFallback className="text-white font-bold text-2xl">{selectedMember.avatar}</AvatarFallback></Avatar>
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">{selectedMember.name}</h3>
                  <div className="flex flex-wrap gap-2 mt-1">
                    <Badge variant="outline" className="bg-white">{selectedMember.relation}</Badge>
                    <Badge variant="outline" className="bg-white">{selectedMember.age} Years Old</Badge>
                    {selectedMember.bloodGroup && <Badge className="bg-rose-500 text-white border-0">{selectedMember.bloodGroup}</Badge>}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <h4 className="flex items-center gap-2 font-bold text-slate-700 px-1"><ClipboardList className="w-4 h-4 text-blue-500" /> General Info</h4>
                  <div className="space-y-2">
                    <InfoRow label="Phone" value={selectedMember.phone || "Not specified"} />
                    <InfoRow label="Email" value={selectedMember.email || "Not specified"} />
                    <InfoRow label="Emergency Contact" value={selectedMember.emergencyContact || "Not specified"} />
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="flex items-center gap-2 font-bold text-slate-700 px-1"><ShieldAlert className="w-4 h-4 text-rose-500" /> Health Conditions</h4>
                  <div className="space-y-2">
                    <InfoRow label="Allergies" value={selectedMember.allergies || "None reported"} color="text-rose-600" />
                    <InfoRow label="Chronic Conditions" value={selectedMember.conditions || "None reported"} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <Card className="bg-blue-50/50 border-blue-100"><CardContent className="p-4"><p className="text-xs text-blue-600 font-bold uppercase mb-1">Dose Adherence</p><p className="text-2xl font-black text-blue-700">{selectedMember.healthScore}%</p></CardContent></Card>
                <Card className="bg-amber-50/50 border-amber-100"><CardContent className="p-4"><p className="text-xs text-amber-600 font-bold uppercase mb-1">Meds Today</p><p className="text-2xl font-black text-amber-700">{selectedMember.medicines}</p></CardContent></Card>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedMember(null)}>Close</Button>
                <Button className="bg-gradient-to-r from-pink-600 to-purple-600 text-white">Edit Profile</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({ label, value, color = "text-slate-900" }: { label: string, value: string, color?: string }) {
  return (
    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
      <p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">{label}</p>
      <p className={`text-sm font-semibold truncate ${color}`}>{value}</p>
    </div>
  );
}

function StatBox({ label, value, color, icon }: any) {
  const colors: any = {
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <div className={`${colors[color]} rounded-xl p-3 flex-1`}>
      <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">{label}</p>
      <div className="flex items-center gap-1.5 font-bold text-lg">{icon} {value}</div>
    </div>
  );
}

function AddFamilyForm({ onClose, onAdd }: { onClose: () => void; onAdd: (member: Partial<FamilyMember>) => void }) {
  const [formData, setFormData] = useState({ 
    name: "", relation: "", age: 0, 
    email: "", phone: "", bloodGroup: "", 
    allergies: "", conditions: "", emergencyContact: "" 
  });
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.email && !otpSent) {
      setIsLoading(true);
      const { error } = await supabase.auth.signInWithOtp({
        email: formData.email,
        options: { shouldCreateUser: false }
      });
      setIsLoading(false);

      if (error) {
        toast.error(`Could not send OTP. Make sure they have a MediBell account. (${error.message})`);
        return;
      }

      setOtpSent(true);
      toast.success(`Real OTP Sent to ${formData.email}! Please ask them for the 6-digit code.`);
      return;
    }

    if (otpSent) {
      if (!otpCode || otpCode.length < 6) {
        toast.error("Please enter the 6-digit OTP.");
        return;
      }
      
      setIsLoading(true);
      const { data, error } = await supabase.auth.verifyOtp({
        email: formData.email,
        token: otpCode,
        type: 'email'
      });
      setIsLoading(false);

      if (error) {
        toast.error(`Invalid OTP: ${error.message}`);
        return;
      }

      supabase.auth.signOut();
      toast.success("Member Verified & Linked to your ID!");
    } else if (formData.phone && !formData.email) {
      toast.success("Member added without OTP (email not provided).");
    }
    
    onAdd(formData);
  };
  
  if (otpSent) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4 py-6">
        <div className="text-center space-y-2 mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="text-xl font-bold">Verify Member</h3>
          <p className="text-slate-500 text-sm">Enter the OTP sent to {formData.email || formData.phone} to link their health data to your account.</p>
        </div>
        <div className="space-y-2">
          <Label className="text-center block">Enter OTP</Label>
          <Input 
            value={otpCode} 
            onChange={e => setOtpCode(e.target.value)} 
            className="text-center text-2xl tracking-widest py-6" 
            placeholder="----" 
            maxLength={6}
            autoFocus
            disabled={isLoading}
          />
        </div>
        <div className="flex justify-end gap-2 pt-6">
          <Button type="button" variant="outline" onClick={() => setOtpSent(false)}>Back</Button>
          <Button type="submit" disabled={isLoading} className="bg-gradient-to-r from-pink-600 to-purple-600 text-white flex-1">{isLoading ? "Verifying..." : "Verify & Link Data"}</Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-2">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Full Name *</Label><Input value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required /></div>
        <div className="space-y-2"><Label>Relation *</Label>
          <Select value={formData.relation} onValueChange={(v) => setFormData(p => ({ ...p, relation: v }))}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Father">Father</SelectItem>
              <SelectItem value="Mother">Mother</SelectItem>
              <SelectItem value="Son">Son</SelectItem>
              <SelectItem value="Daughter">Daughter</SelectItem>
              <SelectItem value="Brother">Brother</SelectItem>
              <SelectItem value="Sister">Sister</SelectItem>
              <SelectItem value="Grandfather">Grandfather</SelectItem>
              <SelectItem value="Grandmother">Grandmother</SelectItem>
              <SelectItem value="Uncle">Uncle</SelectItem>
              <SelectItem value="Aunt">Aunt</SelectItem>
              <SelectItem value="Cousin">Cousin</SelectItem>
              <SelectItem value="Spouse">Spouse</SelectItem>
              <SelectItem value="Other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Age *</Label><Input type="number" value={formData.age || ""} onChange={(e) => setFormData(p => ({ ...p, age: parseInt(e.target.value) || 0 }))} required /></div>
        <div className="space-y-2"><Label>Blood Group</Label>
          <Select value={formData.bloodGroup} onValueChange={(v) => setFormData(p => ({ ...p, bloodGroup: v }))}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Phone</Label><Input type="tel" value={formData.phone} onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))} placeholder="+91" /></div>
        <div className="space-y-2"><Label>Email</Label><Input type="email" value={formData.email} onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))} placeholder="email@example.com" /></div>
      </div>

      <div className="space-y-2"><Label>Emergency Contact Number</Label><Input value={formData.emergencyContact} onChange={(e) => setFormData(p => ({ ...p, emergencyContact: e.target.value }))} /></div>
      
      <div className="space-y-2"><Label>Allergies</Label><Input value={formData.allergies} onChange={(e) => setFormData(p => ({ ...p, allergies: e.target.value }))} placeholder="e.g. Peanuts, Aspirin" /></div>
      
      <div className="space-y-2"><Label>Chronic Conditions</Label><Textarea value={formData.conditions} onChange={(e) => setFormData(p => ({ ...p, conditions: e.target.value }))} placeholder="e.g. Diabetes, Hypertension" /></div>

      <div className="flex justify-end gap-2 pt-4"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={isLoading} className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-8">{isLoading ? "Sending..." : (formData.email ? "Send OTP to Link" : "Save Profile")}</Button></div>
    </form>
  );
}
