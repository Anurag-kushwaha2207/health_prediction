import { useState, useEffect } from "react";
import { Plus, Search, Clock, Pill, Edit, Trash2, Bell, Check, Calendar, Utensils, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Switch } from "./ui/switch";
import { toast } from "sonner";
import { projectId } from "../utils/supabase/info";
import { formatTime } from "../utils/time-utils";
import { supabase } from "../utils/supabase/client";

interface Medicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  times: string[];
  type: string;
  withFood: boolean;
  startDate: string;
  endDate: string;
  notes: string;
  color: string;
  stock: number;
  stockUnit: string;
}

export function MedicinesSimple() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const userId = localStorage.getItem("medibell-user") || "default-user";

  const fetchMedicines = async () => {
    try {
      const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;
      setMedicines(data || []);
    } catch (error) {
      console.error("Error fetching medicines:", error);
      toast.error("Cloud connection error. (Are tables created?)");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, [userId]);

  const handleAddMedicine = async (newMed: Partial<Medicine>) => {
    const t = toast.loading("Adding to Cloud...");
    try {
      const id = Date.now().toString();
      const medToSave = { ...newMed, id, user_id: userId };
      
      const { error } = await supabase
        .from('medicines')
        .insert([medToSave]);

      if (error) throw error;
      
      toast.dismiss(t);
      toast.success(`${medToSave.name} added to Cloud! ☁️`);
      setIsAddDialogOpen(false);
      fetchMedicines();
    } catch (error) {
      toast.dismiss(t);
      console.error(error);
      toast.error("Cloud Error: Could not save (Missing tables in Supabase?)");
    }
  };

  const handleUpdateMedicine = async (updatedMed: Medicine) => {
    const t = toast.loading("Updating Cloud...");
    try {
      const { error } = await supabase
        .from('medicines')
        .update(updatedMed)
        .eq('id', updatedMed.id)
        .eq('user_id', userId);

      if (error) throw error;
      
      toast.dismiss(t);
      toast.success("Updated in Cloud! ☁️");
      setIsEditDialogOpen(false);
      setEditingMedicine(null);
      fetchMedicines();
    } catch (error) {
      toast.dismiss(t);
      toast.error("Cloud Error: Update failed.");
    }
  };

  const handleDeleteMedicine = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete ${name}?`)) return;
    const t = toast.loading("Deleting from Cloud...");
    try {
      const { error } = await supabase
        .from('medicines')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (error) throw error;

      toast.dismiss(t);
      toast.success("Deleted from Cloud! 🗑️");
      fetchMedicines();
    } catch (error) {
      toast.dismiss(t);
      toast.error("Cloud Error: Delete failed.");
    }
  };

  const filteredMedicines = medicines.filter(med =>
    med.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    med.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getTypeColor = (type: string) => {
    const colors: { [key: string]: string } = {
      "Tablet": "bg-blue-500/10 text-blue-700 border-blue-300/30",
      "Capsule": "bg-purple-500/10 text-purple-700 border-purple-300/30",
      "Syrup": "bg-amber-500/10 text-amber-700 border-amber-300/30",
      "Injection": "bg-red-500/10 text-red-700 border-red-300/30",
      "Drops": "bg-cyan-500/10 text-cyan-700 border-cyan-300/30",
      "Inhaler": "bg-emerald-500/10 text-emerald-700 border-emerald-300/30",
      "Vitamin": "bg-emerald-500/10 text-emerald-700 border-emerald-300/30",
      "Diabetes": "bg-rose-500/10 text-rose-700 border-rose-300/30",
      "Blood Pressure": "bg-indigo-500/10 text-indigo-700 border-indigo-300/30",
      "Other": "bg-slate-500/10 text-slate-700 border-slate-300/30"
    };
    return colors[type] || colors["Other"];
  };

  if (isLoading) return <div className="p-6 text-center">Loading medicines...</div>;

  return (
    <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 bg-clip-text text-transparent">My Medicines</h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1">Manage your medication schedule in Cloud</p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)} className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg"><Plus className="w-4 h-4 mr-2" />Add Medicine</Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
        <Input placeholder="Search medicines..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 h-11" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<Pill />} label="Total Meds" value={medicines.length} color="blue" />
        <StatCard icon={<Clock />} label="Daily Doses" value={medicines.reduce((acc, med) => acc + (med.times?.length || 0), 0)} color="emerald" />
        <StatCard icon={<Bell />} label="Active Notifications" value={medicines.length} color="amber" />
        <StatCard icon={<Check />} label="Updates Cloud" value={"Live"} color="purple" />
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredMedicines.length === 0 ? (
          <Card className="py-12 text-center border-dashed border-2"><Pill className="w-16 h-16 mx-auto text-slate-200 mb-4" /><h3 className="text-lg font-semibold text-slate-400">No medicines in Cloud</h3></Card>
        ) : (
          filteredMedicines.map((medicine) => (
            <Card key={medicine.id} className="relative group overflow-hidden bg-white border-slate-100 hover:shadow-xl transition-all">
              <CardHeader className="p-4 sm:pb-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
                  <div className="flex-1 w-full">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 bg-gradient-to-br ${medicine.color || "from-blue-500 to-teal-500"} rounded-xl flex items-center justify-center shadow-lg shrink-0`}><Pill className="w-6 h-6 text-white" /></div>
                      <div className="flex-1 min-w-0"><CardTitle className="text-xl truncate">{medicine.name}</CardTitle><p className="text-sm text-slate-500">{medicine.dosage} • {medicine.frequency}</p></div>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="ghost" size="sm" className="text-blue-600" onClick={() => {setEditingMedicine(medicine); setIsEditDialogOpen(true);}}><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleDeleteMedicine(medicine.id, medicine.name)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:pt-0">
                <div className="flex flex-wrap gap-2 mb-4"><Badge className={getTypeColor(medicine.type)}>{medicine.type}</Badge>{medicine.withFood && <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 flex gap-1"><Utensils className="w-3 h-3" /> With Food</Badge>}</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase text-slate-400">Alarm Times</p>
                    <div className="flex flex-wrap gap-2">{medicine.times?.map((time, idx) => (<Badge key={idx} variant="secondary" className="bg-slate-100 font-mono"><Clock className="w-3 h-3 mr-1" />{formatTime(time)}</Badge>))}</div>
                  </div>
                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase text-slate-400">Stock Status</p>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 flex items-center justify-between">
                      <span className="font-bold text-slate-700">{medicine.stock} {medicine.stockUnit} remaining</span>
                      {medicine.stock <= 5 && <Badge className="bg-red-500">Low</Badge>}
                    </div>
                  </div>
                </div>
                {medicine.notes && (<div className="mt-4 p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-sm text-slate-600 italic">"{medicine.notes}"</div>)}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-xl">
          <DialogHeader><DialogTitle className="text-xl">Add New Medicine</DialogTitle></DialogHeader>
          <AddMedicineForm onClose={() => setIsAddDialogOpen(false)} onAdd={handleAddMedicine} />
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-xl">
          <DialogHeader><DialogTitle className="text-xl">Edit Medicine</DialogTitle></DialogHeader>
          {editingMedicine && <MedicineForm initialData={editingMedicine} onClose={() => {setIsEditDialogOpen(false); setEditingMedicine(null);}} onSubmit={handleUpdateMedicine} buttonText="Update Cloud" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ icon, label, value, color }: any) {
  const colors: any = {
    blue: "bg-blue-50 text-blue-700 border-blue-300/30",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-300/30",
    amber: "bg-amber-50 text-amber-700 border-amber-300/30",
    purple: "bg-purple-50 text-purple-700 border-purple-300/30",
  };
  return (
    <Card className={`border ${colors[color]} backdrop-blur-xl`}><CardContent className="p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-xl sm:text-2xl font-black">{value}</p></CardContent></Card>
  );
}

function AddMedicineForm({ onClose, onAdd }: { onClose: () => void; onAdd: (medicine: Partial<Medicine>) => void }) {
  return <MedicineForm onClose={onClose} onSubmit={onAdd} buttonText="Add to Cloud" />;
}

function MedicineForm({ initialData, onClose, onSubmit, buttonText }: any) {
  const [formData, setFormData] = useState(initialData || {
    name: "", dosage: "", frequency: "Once Daily", times: ["08:00"], type: "Other", withFood: false,
    startDate: new Date().toISOString().split('T')[0], endDate: "", notes: "", color: "from-blue-500 to-teal-500", stock: 30, stockUnit: "tablets"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.dosage) { toast.error("Name and Dosage are required!"); return; }
    onSubmit(formData);
  };

  const frequencyOptions = [
    "Once Daily", "Twice Daily", "Three Times Daily", "Four Times Daily",
    "Weekly", "Khana khane ke baad (After Meals)", "Khali pet (Empty Stomach)", "Sone se pehle (Before Bed)", "As and when required"
  ];

  const typeOptions = ["Tablet", "Capsule", "Syrup", "Injection", "Drops", "Inhaler", "Diabetes", "Blood Pressure", "Vitamin", "Other"];

  return (
    <form onSubmit={handleSubmit} className="space-y-5 py-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5"><Label>Medicine Name *</Label><Input value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required /></div>
        <div className="space-y-1.5"><Label>Dosage *</Label><Input value={formData.dosage} onChange={(e) => setFormData(p => ({ ...p, dosage: e.target.value }))} placeholder="e.g. 500mg" required /></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5"><Label>Type</Label>
          <Select value={formData.type} onValueChange={(v) => setFormData(p => ({ ...p, type: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{typeOptions.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label>Frequency</Label>
          <Select value={formData.frequency} onValueChange={(v) => {
            let nt = ["08:00"];
            if(v === "Twice Daily") nt = ["08:00", "20:00"];
            else if(v === "Three Times Daily") nt = ["08:00", "14:00", "20:00"];
            else if(v === "Four Times Daily") nt = ["08:00", "12:00", "16:00", "20:00"];
            else if(v.includes("Khali pet") || v.includes("Sone se pehle") || v.includes("As and when required")) nt = [];
            else if(v === "Weekly") nt = ["08:00"];
            setFormData(p => ({ ...p, frequency: v, times: nt }));
          }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{frequencyOptions.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {formData.times.length > 0 && (
        <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
          <Label className="flex items-center gap-2"><Clock className="w-4 h-4 text-blue-500" /> Reminder Times</Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {formData.times.map((t: string, i: number) => (
              <div key={i}><Input type="time" value={t} onChange={(e) => {const nt = [...formData.times]; nt[i] = e.target.value; setFormData(p => ({ ...p, times: nt }));}} className="bg-white" /></div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5"><Label>Start Date</Label><Input type="date" value={formData.startDate} onChange={(e) => setFormData(p => ({ ...p, startDate: e.target.value }))} /></div>
        <div className="space-y-1.5"><Label>End Date (Optional)</Label><Input type="date" value={formData.endDate} onChange={(e) => setFormData(p => ({ ...p, endDate: e.target.value }))} /></div>
      </div>

      <div className="flex items-center justify-between p-4 bg-orange-50/50 rounded-xl border border-orange-100">
        <div className="flex items-center gap-2 font-medium text-orange-800"><Utensils className="w-4 h-4" /> Take with food?</div>
        <Switch checked={formData.withFood} onCheckedChange={(c) => setFormData(p => ({ ...p, withFood: c }))} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5"><Label>Initial Stock</Label><Input type="number" value={formData.stock} onChange={(e) => setFormData(p => ({ ...p, stock: parseInt(e.target.value) || 0 }))} /></div>
        <div className="space-y-1.5"><Label>Stock Unit</Label>
          <Select value={formData.stockUnit} onValueChange={(v) => setFormData(p => ({ ...p, stockUnit: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="tablets">Tablets</SelectItem><SelectItem value="ml">ML</SelectItem><SelectItem value="doses">Doses</SelectItem></SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5"><Label className="flex items-center gap-2"><Info className="w-4 h-4 text-blue-500" /> Instructions / Notes</Label><Textarea value={formData.notes} onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))} placeholder="e.g. Do not take with milk" /></div>

      <div className="flex justify-end gap-3 pt-4 border-t"><Button type="button" variant="outline" onClick={onClose} className="px-8">Cancel</Button><Button type="submit" className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-10 font-bold">{buttonText}</Button></div>
    </form>
  );
}
