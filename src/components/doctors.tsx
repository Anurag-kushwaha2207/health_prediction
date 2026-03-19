import { useState, useEffect } from "react";
import { Stethoscope, Plus, Phone, Mail, MapPin, Edit, Trash2, Search, User, Building2, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { toast } from "sonner";
import { projectId } from "../utils/supabase/info";
import { supabase } from "../utils/supabase/client";

interface Doctor {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  email?: string;
  hospital?: string;
  address?: string;
  createdAt: string;
}

export function Doctors() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    specialty: "",
    phone: "",
    email: "",
    hospital: "",
    address: "",
  });

  const userId = localStorage.getItem("medibell-user") || "guest";

  const specialties = [
    "General Physician",
    "Cardiologist",
    "Dermatologist",
    "Neurologist",
    "Orthopedic",
    "Pediatrician",
    "Psychiatrist",
    "Gynecologist",
    "ENT Specialist",
    "Ophthalmologist",
    "Dentist",
    "Other"
  ];

  useEffect(() => {
    fetchDoctors();
  }, [userId]);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('doctors')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;
      setDoctors(data || []);
    } catch (error) {
      console.error("Error fetching doctors:", error);
      toast.error("Cloud connection error (Are tables created?).");
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.specialty || !formData.phone) {
      toast.error("Please fill in all required fields");
      return;
    }

    const t = toast.loading(editingDoctor ? "Updating doctor..." : "Adding doctor...");
    try {
      const doctorId = editingDoctor?.id || `doctor-${Date.now()}`;
      const doctorData = {
        ...formData,
        id: doctorId,
        user_id: userId,
        createdAt: editingDoctor?.createdAt || new Date().toISOString()
      };

      if (editingDoctor) {
        const { error } = await supabase
          .from('doctors')
          .update(doctorData)
          .eq('id', doctorId)
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('doctors')
          .insert([doctorData]);
        if (error) throw error;
      }

      toast.dismiss(t);
      toast.success(editingDoctor ? "Updated in Supabase! ☁️" : "Added to Supabase! ☁️");
      setDialogOpen(false);
      resetForm();
      fetchDoctors();
    } catch (error) {
      toast.dismiss(t);
      console.error("Error saving doctor:", error);
      toast.error("Failed to save to Supabase. (Missing tables?)");
    }
  };

  const handleDelete = async (doctor: Doctor) => {
    if (!confirm(`Are you sure you want to delete Dr. ${doctor.name}?`)) return;

    const t = toast.loading("Deleting from Supabase...");
    try {
      const { error } = await supabase
        .from('doctors')
        .delete()
        .eq('id', doctor.id)
        .eq('user_id', userId);

      if (error) throw error;

      toast.dismiss(t);
      toast.success("Deleted from Supabase! 🗑️");
      fetchDoctors();
    } catch (error) {
      toast.dismiss(t);
      console.error("Error deleting doctor:", error);
      toast.error("Failed to delete from Supabase.");
    }
  };

  const handleEdit = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setFormData({
      name: doctor.name,
      specialty: doctor.specialty,
      phone: doctor.phone,
      email: doctor.email || "",
      hospital: doctor.hospital || "",
      address: doctor.address || "",
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      specialty: "",
      phone: "",
      email: "",
      hospital: "",
      address: "",
    });
    setEditingDoctor(null);
  };

  const filteredDoctors = doctors.filter(doctor =>
    doctor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doctor.specialty.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doctor.hospital?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 min-h-screen">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center text-white shadow-lg">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-green-600 bg-clip-text text-transparent">My Doctors</h1>
            <p className="text-sm text-slate-500">Cloud-sync enabled contacts</p>
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-teal-500 to-emerald-500 text-white"><Plus className="w-4 h-4 mr-2" />Add Doctor</Button>
          </DialogTrigger>
          <DialogContent className="bg-white/95 backdrop-blur-xl">
            <DialogHeader><DialogTitle>{editingDoctor ? "Edit Doctor" : "Add Doctor"}</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Name *</Label><Input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required /></div>
                <div className="space-y-2"><Label>Specialty *</Label>
                  <Select value={formData.specialty} onValueChange={v => setFormData({ ...formData, specialty: v })}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{specialties.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Phone *</Label><Input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} required /></div>
                <div className="space-y-2"><Label>Email</Label><Input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} /></div>
              </div>
              <div className="space-y-2"><Label>Hospital</Label><Input value={formData.hospital} onChange={e => setFormData({ ...formData, hospital: e.target.value })} /></div>
              <div className="space-y-2"><Label>Address</Label><Input value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} /></div>
              <Button type="submit" className="w-full bg-teal-600 text-white">{editingDoctor ? "Update" : "Add"} Doctor</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
        <Input placeholder="Search doctors by name or hospital..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 h-11" />
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading Cloud Contacts...</div>
      ) : filteredDoctors.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-2"><Stethoscope className="w-12 h-12 mx-auto mb-4 text-slate-200" /><p className="text-slate-500">No doctors found in Cloud</p></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map(doctor => (
            <Card key={doctor.id} className="p-5 hover:shadow-xl transition-all hover:-translate-y-1 bg-white border-slate-100">
              <div className="flex gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600 font-bold text-xl shadow-inner">{doctor.name[0]}</div>
                <div className="flex-1 min-w-0"><h3 className="font-bold text-lg truncate">Dr. {doctor.name}</h3><Badge variant="secondary" className="bg-teal-50 text-teal-700 hover:bg-teal-50 border-0">{doctor.specialty}</Badge></div>
              </div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg"><Phone className="w-4 h-4 text-teal-500" />{doctor.phone}</div>
                {doctor.email && <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg truncate"><Mail className="w-4 h-4 text-teal-500" />{doctor.email}</div>}
                {doctor.hospital && <div className="flex items-start gap-2 bg-slate-50 p-2 rounded-lg"><Building2 className="w-4 h-4 text-teal-500 mt-0.5" /><span className="flex-1">{doctor.hospital}</span></div>}
              </div>
              <div className="flex gap-2 mt-5 pt-4 border-t border-slate-50">
                <Button variant="outline" size="sm" className="flex-1 border-slate-200" onClick={() => handleEdit(doctor)}><Edit className="w-3 h-3 mr-2" />Edit</Button>
                <Button variant="outline" size="sm" className="text-red-500 border-red-100 hover:bg-red-50 hover:text-red-600 hover:border-red-200" onClick={() => handleDelete(doctor)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Restore Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
        <Card className="bg-gradient-to-br from-teal-500/10 to-emerald-500/10 backdrop-blur-xl border border-teal-200/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center shadow-lg"><Stethoscope className="w-5 h-5 text-white" /></div>
              <div><p className="text-sm text-teal-600/80">Total Doctors</p><p className="text-2xl font-bold text-teal-700">{doctors.length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 backdrop-blur-xl border border-blue-200/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg"><Building2 className="w-5 h-5 text-white" /></div>
              <div><p className="text-sm text-blue-600/80">Specialties</p><p className="text-2xl font-bold text-blue-700">{new Set(doctors.map(d => d.specialty)).size}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-violet-500/10 to-purple-500/10 backdrop-blur-xl border border-violet-200/30">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center shadow-lg"><Clock className="w-5 h-5 text-white" /></div>
              <div><p className="text-sm text-violet-600/80">Emergency Listed</p><p className="text-2xl font-bold text-violet-700">{doctors.length}</p></div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
