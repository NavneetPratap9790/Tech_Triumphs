import React, { useState, useEffect } from "react";
import { 
  ArrowLeft, 
  ArrowRight, 
  CheckCircle2, 
  MessageSquare, 
  Award, 
  Trophy, 
  Calendar, 
  Clock, 
  MapPin, 
  Ticket, 
  LogIn, 
  Lock, 
  ShieldCheck, 
  Link, 
  RefreshCw, 
  AlertTriangle, 
  Check, 
  Loader2, 
  FileSpreadsheet, 
  User as UserIcon, 
  GraduationCap 
} from "lucide-react";
import { UpcomingEvent } from "../data/clubData";
import { fetchEvents, fetchTeam, uploadImage, ROLE_MAP_TO_DB, ROLE_MAP_FROM_DB } from "../services/dbService";
import { db, getAccessToken, OperationType, handleFirestoreError } from "../firebase";
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where,
  serverTimestamp,
  deleteDoc,
  Timestamp
} from "firebase/firestore";
import { User as FirebaseUser } from "firebase/auth";
import links from "../data/links.json";

interface RegisterPageProps {
  selectedEventId: string | null;
  onNavigate: (view: string, extra?: string) => void;
  user: FirebaseUser | null;
  onLogin: () => void;
}

export function RegisterPage({ selectedEventId, onNavigate, user, onLogin }: RegisterPageProps) {
  const [dbEvents, setDbEvents] = useState<UpcomingEvent[]>([]);

  useEffect(() => {
    async function loadDbEvents() {
      try {
        const { upcoming } = await fetchEvents();
        setDbEvents(upcoming);
      } catch (err) {
        console.error("Error loading events in RegisterPage:", err);
      }
    }
    loadDbEvents();
  }, []);

  const defaultEvent = dbEvents[0] || {
    id: "event-ai-hackathon",
    title: "AI Hackathon 2025",
    description: "Build AI solutions for real-world problems.",
    month: "Jun",
    day: "20",
    year: "2025",
    tags: ["Hackathon", "Team Event"],
    category: "HACKATHON",
    dateFormatted: "20 June, 2025",
    timeFormatted: "09:00 AM",
    venue: "Main Audi, Campus"
  };
  const selectedEvent = dbEvents.find(e => e.id === selectedEventId) || defaultEvent;

  // Active form data
  const [formData, setFormData] = useState({
    fullName: "",
    rollNumber: "",
    admissionId: "",
    branch: "",
    section: "",
    year: "",
    email: "",
    phone: "",
  });

  // Page States
  const [loading, setLoading] = useState(true);
  const [existingRegistration, setExistingRegistration] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Admin Mode States
  const isAdminView = selectedEventId === "admin" || (window.location.hash.includes("admin") && user?.email === "a2023cs9790@imsec.ac.in");
  const [adminSheets, setAdminSheets] = useState<Record<string, { sheetId: string; url: string }>>({});
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [adminSavingEventId, setAdminSavingEventId] = useState<string | null>(null);
  const [syncingRegId, setSyncingRegId] = useState<string | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);

  // Expanded Supervisor Admin Portal States
  const [adminTab, setAdminTab] = useState<"sheets" | "events" | "roster">("sheets");
  const [adminEvents, setAdminEvents] = useState<any[]>([]);
  const [adminTeam, setAdminTeam] = useState<any[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isEditingEvent, setIsEditingEvent] = useState<string | null>(null);
  const [isEditingTeam, setIsEditingTeam] = useState<string | null>(null);

  const initialEventForm = {
    id: "",
    title: "",
    description: "",
    date: "",
    venue: "",
    category: "HACKATHON",
    googleSheetId: "",
    imageUrl: "",
    status: "upcoming"
  };

  const initialTeamForm = {
    id: "",
    name: "",
    role: "Core Member",
    subtitle: "",
    department: "",
    linkedinUrl: "",
    githubUrl: "",
    skills: "",
    imageUrl: "",
    orderIndex: 0
  };

  const [eventForm, setEventForm] = useState(initialEventForm);
  const [teamForm, setTeamForm] = useState(initialTeamForm);

  // Sync / Load Events & Team list directly inside Administrative console 
  const loadAdminEventsAndTeam = async () => {
    try {
      const { all } = await fetchEvents();
      setAdminEvents(all);
      const teamList = await fetchTeam();
      setAdminTeam(teamList);
    } catch (err) {
      console.error("Failed to load events and team list in admin tab:", err);
    }
  };

  // Profile and Poster upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: "event" | "team") => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const pathStr = target === "event" 
        ? `events/${Date.now()}_${file.name}` 
        : `team/${Date.now()}_${file.name}`;
      const url = await uploadImage(pathStr, file);
      if (target === "event") {
        setEventForm(prev => ({ ...prev, imageUrl: url }));
      } else {
        setTeamForm(prev => ({ ...prev, imageUrl: url }));
      }
      alert("Image uploaded to Firebase Storage successfully!");
    } catch (err: any) {
      alert(`Image upload failed: ${err.message}`);
    } finally {
      setUploadingImage(false);
    }
  };

  // Save Event helper
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.id || !eventForm.title) {
      alert("Please provide unique Event ID and Title.");
      return;
    }

    try {
      setAdminLoading(true);
      const dateTarget = eventForm.date ? new Date(eventForm.date) : new Date();
      
      const payload = {
        id: eventForm.id.trim(),
        title: eventForm.title.trim(),
        description: eventForm.description.trim(),
        date: Timestamp.fromDate(dateTarget),
        venue: eventForm.venue.trim() || "Main Audi, Campus",
        category: eventForm.category,
        imageUrl: eventForm.imageUrl || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&q=80&w=600",
        status: eventForm.status,
        googleSheetId: eventForm.googleSheetId.trim(),
        createdAt: Timestamp.now()
      };

      await setDoc(doc(db, "events", payload.id), payload);
      alert("Event saved/updated in Firestore successfully!");
      setEventForm(initialEventForm);
      setIsEditingEvent(null);
      await loadAdminEventsAndTeam();
      
      // quiet triggers trigger app reload event
      const { upcoming } = await fetchEvents();
      setDbEvents(upcoming);
    } catch (err: any) {
      alert(`Error saving event: ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  };

  // Delete Event helper
  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm("Are you sure you want to delete this event from the database?")) return;
    try {
      setAdminLoading(true);
      await deleteDoc(doc(db, "events", eventId));
      alert("Event deleted successfully!");
      await loadAdminEventsAndTeam();
      const { upcoming } = await fetchEvents();
      setDbEvents(upcoming);
    } catch (err: any) {
      alert(`Error deleting event: ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  };

  // Save Team Member helper
  const handleSaveTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamForm.id || !teamForm.name) {
      alert("Please provide unique Member ID and Name.");
      return;
    }

    try {
      setAdminLoading(true);
      const mappedRole = ROLE_MAP_TO_DB[teamForm.role] || "Core Member";
      
      const payload = {
        id: teamForm.id.trim(),
        name: teamForm.name.trim(),
        role: mappedRole,
        subtitle: teamForm.subtitle.trim() || teamForm.role,
        department: teamForm.department.trim() || "Computer Science",
        linkedinUrl: teamForm.linkedinUrl.trim() || "https://linkedin.com",
        githubUrl: teamForm.githubUrl.trim() || "https://github.com",
        skills: teamForm.skills.trim() || "React • Tech • Design",
        imageUrl: teamForm.imageUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150",
        orderIndex: Number(teamForm.orderIndex) || 0
      };

      await setDoc(doc(db, "team", payload.id), payload);
      alert("Team member saved/updated in Firestore successfully!");
      setTeamForm(initialTeamForm);
      setIsEditingTeam(null);
      await loadAdminEventsAndTeam();
    } catch (err: any) {
      alert(`Error saving team member: ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  };

  // Delete Team Member helper
  const handleDeleteTeamMember = async (memberId: string) => {
    if (!confirm("Are you sure you want to delete this team member?")) return;
    try {
      setAdminLoading(true);
      await deleteDoc(doc(db, "team", memberId));
      alert("Team member deleted from Firestore.");
      await loadAdminEventsAndTeam();
    } catch (err: any) {
      alert(`Error deleting team member: ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  };

  // Parse Google Sheets URL helper to extract spreadsheet ID
  const extractSpreadsheetId = (urlOrId: string): string => {
    const match = urlOrId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : urlOrId.trim();
  };

  // Sync state & values to Google Sheets API
  const appendRowToGoogleSheet = async (sheetId: string, rowValues: any[]) => {
    const token = await getAccessToken();
    if (!token) {
      throw new Error("No active Google OAuth credentials. Sign-in to sync.");
    }

    const rangesToTry = ["A1", "Sheet1!A1", "Form Responses 1!A1"];
    let sheetErrorMsg = "Failed to sync to Google Sheet";

    for (const range of rangesToTry) {
      try {
        const response = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              values: [rowValues]
            })
          }
        );

        if (response.ok) {
          return true; // Sync Succeeded!
        }

        const resData = await response.json();
        sheetErrorMsg = resData.error?.message || response.statusText;
      } catch (err: any) {
        sheetErrorMsg = err?.message || String(err);
      }
    }
    throw new Error(sheetErrorMsg);
  };

  // Load User Configuration Profile or Already Registered Event Pass
  useEffect(() => {
    async function loadUserState() {
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // 1. Load cached profile info if any to auto-fill
        const profileRef = doc(db, "users", user.uid);
        const profileSnap = await getDoc(profileRef);
        
        let loadedProfile = {
          fullName: user.displayName || "",
          email: user.email || "",
          rollNumber: "",
          admissionId: "",
          branch: "",
          section: "",
          year: "",
          phone: "",
        };

        if (profileSnap.exists()) {
          const profileData = profileSnap.data();
          loadedProfile = {
            ...loadedProfile,
            rollNumber: profileData.rollNumber || "",
            admissionId: profileData.admissionId || "",
            branch: profileData.branch || "",
            section: profileData.section || "",
            year: profileData.year || "",
            phone: profileData.phone || "",
          };
        }

        setFormData(loadedProfile);

        // 2. Anti-spam / Fetch Existing registration for this specific event
        const rId = `${user.uid}_${selectedEvent.id}`;
        const regRef = doc(db, "registrations", rId);
        const regSnap = await getDoc(regRef);

        if (regSnap.exists()) {
          setExistingRegistration(regSnap.data());
        } else {
          setExistingRegistration(null);
        }
      } catch (err) {
        console.error("Error loading profile or registration:", err);
      } finally {
        setLoading(false);
      }
    }

    if (!isAdminView) {
      loadUserState();
    }
  }, [user, selectedEventId, isAdminView]);

  // Load Admin Data (Event Sheets and Live Registrations List)
  useEffect(() => {
    async function loadAdminData() {
      if (!user || user.email !== "a2023cs9790@imsec.ac.in" || !isAdminView) return;
      
      setAdminLoading(true);
      try {
        // Load initial events & team roster too
        await loadAdminEventsAndTeam();

        // Fetch All Event Sheet Configurations
        const { all: allEvents } = await fetchEvents();
        const sheetsData: Record<string, any> = {};
        for (const ev of allEvents) {
          const cfgSnap = await getDoc(doc(db, "events_config", ev.id));
          if (cfgSnap.exists()) {
            const data = cfgSnap.data();
            sheetsData[ev.id] = {
              sheetId: data.sheetId || "",
              url: data.sheetUrl || ""
            };
          } else {
            sheetsData[ev.id] = { sheetId: "", url: "" };
          }
        }
        setAdminSheets(sheetsData);

        // Fetch All Event registrations from Firestore
        const regRef = collection(db, "registrations");
        const regSnap = await getDocs(regRef);
        const loadedRegs: any[] = [];
        regSnap.forEach((d) => {
          loadedRegs.push(d.data());
        });
        
        // Sort registrations by creation time
        loadedRegs.sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds);
        setRegistrations(loadedRegs);
      } catch (err) {
        console.error("Failed to load admin panel details:", err);
      } finally {
        setAdminLoading(false);
      }
    }

    if (isAdminView) {
      loadAdminData();
    }
  }, [user, isAdminView]);

  // Handle Form Input Adjustments
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const validateForm = () => {
    const tempErrors: Record<string, string> = {};
    if (!formData.fullName.trim()) tempErrors.fullName = "Full Name is required";
    if (!formData.rollNumber.trim()) tempErrors.rollNumber = "Roll Number is required";
    if (!formData.admissionId.trim()) tempErrors.admissionId = "Admission ID is required";
    if (!formData.branch) tempErrors.branch = "Please select your college branch";
    if (!formData.section) tempErrors.section = "Section is required";
    if (!formData.year) tempErrors.year = "Please identify your academic year";
    
    // Email Check
    if (!formData.email) {
      tempErrors.email = "Email ID is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      tempErrors.email = "Please enter a valid Email ID";
    }

    // Phone Check
    if (!formData.phone) {
      tempErrors.phone = "Phone Number is required";
    } else if (formData.phone.length < 10) {
      tempErrors.phone = "Phone Number must contain at least 10 digits";
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  // Submit Registration & Trigger Auto sheets-replication
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (validateForm()) {
      setIsSubmitting(true);
      const registrationId = `${user.uid}_${selectedEvent.id}`;
      const ticketNumber = `TI-${selectedEvent.id.substring(6, 10).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      
      const payload = {
        registrationId,
        userId: user.uid,
        userName: formData.fullName,
        userEmail: formData.email,
        userPhoto: user.photoURL || "",
        eventId: selectedEvent.id,
        eventTitle: selectedEvent.title,
        rollNumber: formData.rollNumber.trim(),
        admissionId: formData.admissionId.trim(),
        branch: formData.branch,
        section: formData.section,
        year: formData.year,
        phone: formData.phone.trim(),
        ticketNumber,
        createdAt: new Date(), // Local fallback client creation field inside document for sorting
        sheetSynced: false,
        sheetError: ""
      };

      try {
        // 1. Persistent Profile storage updates for instant auto-fill later
        await setDoc(doc(db, "users", user.uid), {
          uid: user.uid,
          name: formData.fullName,
          email: formData.email,
          photoURL: user.photoURL || "",
          rollNumber: formData.rollNumber.trim(),
          admissionId: formData.admissionId.trim(),
          branch: formData.branch,
          section: formData.section,
          year: formData.year,
          phone: formData.phone.trim(),
          createdAt: new Date().toISOString()
        }, { merge: true });

        // 2. Fetch specific Spreadsheet Target ID configured by Admin
        let targetSheetId = "";
        const configSnap = await getDoc(doc(db, "events_config", selectedEvent.id));
        if (configSnap.exists()) {
          targetSheetId = configSnap.data().sheetId || "";
        }
        if (!targetSheetId && (selectedEvent as any).googleSheetId) {
          targetSheetId = extractSpreadsheetId((selectedEvent as any).googleSheetId);
        }

        // 3. Attempt Google Sheets Syncing immediately
        if (targetSheetId) {
          try {
            const timestamp = new Date().toLocaleString();
            const valuesRow = [
              timestamp,
              ticketNumber,
              formData.fullName,
              formData.email,
              formData.phone,
              formData.rollNumber.toUpperCase(),
              formData.admissionId.toUpperCase(),
              formData.branch,
              formData.section,
              formData.year
            ];

            await appendRowToGoogleSheet(targetSheetId, valuesRow);
            payload.sheetSynced = true;
          } catch (sheetErr: any) {
            console.error("Initial sheet sync deferred:", sheetErr);
            payload.sheetError = sheetErr.message || String(sheetErr);
          }
        } else {
          payload.sheetError = "Configuration Pending: Administrator has not mapped this event to a Google Sheet link.";
        }

        // 4. Save registration document to Firestore
        await setDoc(doc(db, "registrations", registrationId), payload);
        
        setExistingRegistration(payload);
        setIsSubmitting(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err: any) {
        setIsSubmitting(false);
        try {
          handleFirestoreError(err, OperationType.CREATE, `/registrations/${registrationId}`);
        } catch (typedErr: any) {
          alert(`Database Error matching security guidelines:\n${typedErr.message}`);
        }
      }
    }
  };

  // Admin spreadsheet linker update triggers
  const saveEventSheetConfig = async (evId: string, urlStr: string) => {
    setAdminSavingEventId(evId);
    const parsedId = extractSpreadsheetId(urlStr);
    
    try {
      await setDoc(doc(db, "events_config", evId), {
        eventId: evId,
        sheetId: parsedId,
        sheetUrl: urlStr,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      setAdminSheets(prev => ({
        ...prev,
        [evId]: { sheetId: parsedId, url: urlStr }
      }));
    } catch (err: any) {
      alert(`Failed to save config: ${err.message}`);
    } finally {
      setAdminSavingEventId(null);
    }
  };

  // Admin forceful trigger to manually sync attendee records
  const runManuallySync = async (reg: any) => {
    setSyncingRegId(reg.registrationId);
    try {
      let targetSheetId = "";
      const configSnap = await getDoc(doc(db, "events_config", reg.eventId));
      if (configSnap.exists()) {
        targetSheetId = configSnap.data().sheetId || "";
      }

      if (!targetSheetId) {
        throw new Error("No Google Sheet registered yet for this target event.");
      }

      const timestamp = new Date().toLocaleString();
      const valuesRow = [
        timestamp,
        reg.ticketNumber,
        reg.userName,
        reg.userEmail,
        reg.phone || "",
        reg.rollNumber?.toUpperCase() || "",
        reg.admissionId?.toUpperCase() || "",
        reg.branch || "",
        reg.section || "",
        reg.year || ""
      ];

      await appendRowToGoogleSheet(targetSheetId, valuesRow);

      // Save sync status to Firestore on success
      await updateDoc(doc(db, "registrations", reg.registrationId), {
        sheetSynced: true,
        sheetError: ""
      });

      // Update local state in live admin table view
      setRegistrations(prev => prev.map(r => r.registrationId === reg.registrationId ? { ...r, sheetSynced: true, sheetError: "" } : r));
    } catch (err: any) {
      await updateDoc(doc(db, "registrations", reg.registrationId), {
        sheetSynced: false,
        sheetError: err.message || String(err)
      });
      setRegistrations(prev => prev.map(r => r.registrationId === reg.registrationId ? { ...r, sheetSynced: false, sheetError: err.message || String(err) } : r));
      alert(`Sync Error: ${err.message}`);
    } finally {
      setSyncingRegId(null);
    }
  };

  /* ==================== SCREEN: LOADING STATE SKELETON ==================== */
  if (loading || (isAdminView && adminLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070707]">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 text-lime-primary animate-spin mx-auto" />
          <p className="text-sm text-neutral-400 font-mono tracking-wider font-bold">LOADING TECH SYSTEM SECURE DATA...</p>
        </div>
      </div>
    );
  }

  /* ==================== SCREEN: HIGH PRIVILEGE ADMIN DASHBOARD ==================== */
  if (isAdminView) {
    return (
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-10 min-h-screen text-white bg-[#0A0A0A]">
        {/* Back navigation */}
        <button 
          onClick={() => onNavigate("home")}
          className="inline-flex items-center text-xs font-bold text-neutral-400 hover:text-white mb-8 transition-colors cursor-pointer group uppercase tracking-wider"
        >
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          <span>Exit Console</span>
        </button>

        {/* Dashboard Title */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-neutral-900">
          <div>
            <div className="flex items-center gap-1.5 text-lime-primary text-xs font-bold tracking-widest uppercase mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Supervisor Authorization Console</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black uppercase font-display leading-[0.9]">
              Google Sheets <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-lime-primary to-emerald-400">Integration Core.</span>
            </h1>
          </div>
          <div className="bg-neutral-950 border border-neutral-900 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-lime-primary/10 border border-lime-primary/30 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-lime-primary" />
            </div>
            <div className="text-xs">
              <p className="font-extrabold font-mono text-neutral-400">ACTIVE SUPERVISOR NODE</p>
              <p className="text-[10px] text-lime-primary mt-0.5">a2023cs9790@imsec.ac.in</p>
            </div>
          </div>
        </div>

        {/* Dynamic Navigation Tabs inside Administrative Console */}
        <div className="flex items-center gap-2 mt-8 mb-10 bg-neutral-950 p-1.5 rounded-2xl border border-neutral-900 max-w-xl">
          <button 
            type="button"
            onClick={() => setAdminTab("sheets")}
            className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer ${
              adminTab === "sheets" 
                ? "bg-[#DFFF00] text-black font-black shadow-md shadow-[#DFFF00]/10" 
                : "text-neutral-400 hover:text-white bg-transparent"
            }`}
          >
            Google Sheets
          </button>
          <button 
            type="button"
            onClick={() => { setAdminTab("events"); loadAdminEventsAndTeam(); }}
            className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer ${
              adminTab === "events" 
                ? "bg-[#DFFF00] text-black font-black shadow-md shadow-[#DFFF00]/10" 
                : "text-neutral-400 hover:text-white bg-transparent"
            }`}
          >
            Events Portal
          </button>
          <button 
            type="button"
            onClick={() => { setAdminTab("roster"); loadAdminEventsAndTeam(); }}
            className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer ${
              adminTab === "roster" 
                ? "bg-[#DFFF00] text-black font-black shadow-md shadow-[#DFFF00]/10" 
                : "text-neutral-400 hover:text-white bg-transparent"
            }`}
          >
            Team Roster
          </button>
        </div>

        {/* Tab content rendering */}
        {adminTab === "sheets" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Section A: Sheets mapping forms */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold uppercase font-display tracking-wide text-neutral-200">
                  Event Spreadsheet Anchors
                </h2>
                <p className="text-xs text-neutral-500">
                  Provide valid Google Sheets edit URLs or spreadsheet IDs. New registrations will self-write user details in real-time.
                </p>
              </div>

              <div className="space-y-5">
                {adminEvents.map((ev) => {
                  const sheetVal = adminSheets[ev.id] || { sheetId: "", url: "" };
                  return (
                    <div key={ev.id} className="bg-neutral-950 border border-neutral-900 rounded-2xl p-5 space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[9px] uppercase font-bold tracking-widest text-[#DFFF00] font-label">
                            {ev.category || "EVENT"}
                          </span>
                          <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display mt-0.5 truncate max-w-[210px]">
                            {ev.title}
                          </h3>
                        </div>
                        <span className="text-[9px] font-mono text-neutral-600 uppercase font-black">{ev.id}</span>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-[10px] uppercase font-black text-neutral-400 font-label">
                          Spreadsheet URL or Edit ID:
                        </label>
                        <div className="flex gap-2">
                          <input 
                            type="text"
                            defaultValue={sheetVal.url}
                            placeholder="Paste Google Sheets edit URL..."
                            id={`input-sheet-${ev.id}`}
                            className="flex-grow bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary selection:bg-lime-primary selection:text-black font-semibold font-mono"
                          />
                          <button
                            onClick={() => {
                              const el = document.getElementById(`input-sheet-${ev.id}`) as HTMLInputElement;
                              if (el) saveEventSheetConfig(ev.id, el.value);
                            }}
                            disabled={adminSavingEventId === ev.id}
                            className="bg-lime-primary text-black hover:bg-white px-4 py-2 rounded-xl text-xs font-bold font-label tracking-wide flex items-center justify-center shrink-0 transition-all disabled:opacity-50"
                          >
                            {adminSavingEventId === ev.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <span>Save Link</span>
                            )}
                          </button>
                        </div>
                        {sheetVal.sheetId && (
                          <div className="flex items-center gap-1.5 pt-1 text-[10px] text-neutral-500 font-semibold font-mono truncate">
                            <Check className="w-3.5 h-3.5 text-lime-primary shrink-0" />
                            <span>Mapped ID: {sheetVal.sheetId}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section B: Registrations status list */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold uppercase font-display tracking-wide text-neutral-200">
                  Live Participant Database
                </h2>
                <p className="text-xs text-neutral-500">
                  Auditing user compliance records with dynamic synchronization health logs.
                </p>
              </div>

              {registrations.length === 0 ? (
                <div className="bg-neutral-950 border border-neutral-900 rounded-3xl p-10 text-center text-neutral-500 space-y-2">
                  <Ticket className="w-10 h-10 text-neutral-700 mx-auto" />
                  <p className="text-xs uppercase font-mono font-bold">No active registrations synced in registry.</p>
                </div>
              ) : (
                <div className="bg-neutral-950 border border-neutral-900 rounded-2xl overflow-hidden">
                  <div className="max-h-[620px] overflow-y-auto">
                    <table className="w-full text-xs text-left text-neutral-400 font-sans border-collapse">
                      <thead className="bg-[#111] text-neutral-400 uppercase font-bold text-[10px] tracking-wider border-b border-neutral-900 sticky top-0">
                        <tr>
                          <th className="px-5 py-4">Participant</th>
                          <th className="px-5 py-4">Affiliation & ID</th>
                          <th className="px-5 py-4">Event Target</th>
                          <th className="px-5 py-4 text-center">Sheet Sync</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-900/60 font-medium">
                        {registrations.map((reg) => (
                          <tr key={reg.registrationId} className="hover:bg-neutral-900/40 transition-colors">
                            <td className="px-5 py-4 flex items-center gap-3">
                              <img 
                                src={reg.userPhoto || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=600"} 
                                alt={reg.userName}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full border border-neutral-800 shrink-0 object-cover"
                              />
                              <div className="space-y-1 leading-none">
                                <div className="text-white font-extrabold text-xs tracking-wide uppercase truncate max-w-[120px]">{reg.userName}</div>
                                <div className="text-[10px] text-neutral-500 truncate max-w-[120px]">{reg.userEmail}</div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="space-y-1 leading-none">
                                <div className="text-neutral-300 font-bold uppercase font-mono">{reg.rollNumber}</div>
                                <div className="text-[10px] text-neutral-500 truncate uppercase mt-0.5 max-w-[120px]">
                                  {reg.branch} • Sec {reg.section}
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4 uppercase font-display font-semibold tracking-wider text-neutral-300 truncate max-w-[130px]" title={reg.eventTitle}>
                              {reg.eventTitle}
                            </td>
                            <td className="px-5 py-4 text-center">
                              {reg.sheetSynced ? (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold font-mono text-[9px] uppercase">
                                  <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                  <span>Synced</span>
                                </div>
                              ) : (
                                <div className="flex flex-col items-center gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold font-mono text-[9px] uppercase" title={reg.sheetError || "Configuration error"}>
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>Failed</span>
                                  </span>
                                  <button
                                    onClick={() => runManuallySync(reg)}
                                    disabled={syncingRegId === reg.registrationId}
                                    className="text-[10px] text-lime-primary hover:text-white flex items-center justify-center gap-0.5 transition-colors disabled:opacity-40"
                                  >
                                    {syncingRegId === reg.registrationId ? (
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span className="underline font-bold font-mono uppercase">Retry</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Event Tab Workspace */}
        {adminTab === "events" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left form column */}
            <div className="lg:col-span-5 bg-neutral-950 p-6 rounded-2xl border border-neutral-900 space-y-6">
              <div className="border-b border-neutral-900 pb-4">
                <h2 className="text-xl font-bold uppercase font-display">
                  {isEditingEvent ? "Edit Event Document" : "Create Club Event"}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Drafting secure event schema blocks.
                </p>
              </div>

              <form onSubmit={handleSaveEvent} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Unique Event ID:</label>
                  <input 
                    type="text"
                    required
                    disabled={!!isEditingEvent}
                    value={eventForm.id}
                    placeholder="e.g. event-ai-hackathon"
                    onChange={(e) => setEventForm(prev => ({ ...prev, id: e.target.value.toLowerCase().replace(/\s+/g, "-") }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary font-mono font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Event Title:</label>
                  <input 
                    type="text"
                    required
                    value={eventForm.title}
                    placeholder="e.g. Prompt Battle 2025"
                    onChange={(e) => setEventForm(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Category:</label>
                    <select 
                      value={eventForm.category}
                      onChange={(e) => setEventForm(prev => ({ ...prev, category: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                    >
                      <option value="HACKATHON">HACKATHON</option>
                      <option value="WORKSHOP">WORKSHOP</option>
                      <option value="COMPETITION">COMPETITION</option>
                      <option value="DESIGN">DESIGN</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Status Type:</label>
                    <select 
                      value={eventForm.status}
                      onChange={(e) => setEventForm(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="archived">Archived / Past</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Event Date & Time:</label>
                    <input 
                      type="datetime-local"
                      required
                      value={eventForm.date}
                      onChange={(e) => setEventForm(prev => ({ ...prev, date: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-mono font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Venue / Location:</label>
                    <input 
                      type="text"
                      required
                      value={eventForm.venue}
                      placeholder="e.g. Audi 1"
                      onChange={(e) => setEventForm(prev => ({ ...prev, venue: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Description Notes:</label>
                  <textarea 
                    rows={3}
                    value={eventForm.description}
                    placeholder="Describe event contents here..."
                    onChange={(e) => setEventForm(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Default Target Google Sheet ID (Optional):</label>
                  <input 
                    type="text"
                    value={eventForm.googleSheetId}
                    placeholder="Leave empty or provide spreadsheet Id"
                    onChange={(e) => setEventForm(prev => ({ ...prev, googleSheetId: e.target.value }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary font-mono"
                  />
                </div>

                {/* Poster image upload structure with drag / file click trigger */}
                <div className="space-y-2">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Poster Cover Image:</label>
                  
                  <div className="flex items-center gap-4">
                    <div className="shrink-0 w-16 h-16 rounded-xl border border-neutral-800 bg-neutral-900 overflow-hidden flex items-center justify-center">
                      {eventForm.imageUrl ? (
                        <img src={eventForm.imageUrl} alt="Thumbnail Cover" className="w-full h-full object-cover" />
                      ) : (
                        <Calendar className="w-6 h-6 text-neutral-600" />
                      )}
                    </div>
                    <div className="flex-grow space-y-1.5">
                      <input 
                        type="file"
                        accept="image/*"
                        id="event-image-file"
                        onChange={(e) => handleImageUpload(e, "event")}
                        className="hidden"
                      />
                      <label 
                        htmlFor="event-image-file"
                        className="inline-flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-850 text-white border border-neutral-800 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-all uppercase"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span>Choose Poster Photo</span>
                        )}
                      </label>
                      <p className="text-[10px] text-neutral-500 truncate max-w-[200px]" title={eventForm.imageUrl}>
                        Url: {eventForm.imageUrl || "No Image Linked"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-neutral-900/60">
                  <button
                    type="submit"
                    disabled={uploadingImage}
                    className="flex-grow bg-[#DFFF00] text-black hover:bg-white py-3 px-4 rounded-xl text-xs font-black font-label uppercase tracking-widest transition-all disabled:opacity-50 text-center cursor-pointer"
                  >
                    {isEditingEvent ? "Update Event Document" : "Save / Publish Event"}
                  </button>
                  {isEditingEvent && (
                    <button
                      type="button"
                      onClick={() => {
                        setEventForm(initialEventForm);
                        setIsEditingEvent(null);
                      }}
                      className="bg-neutral-900 hover:bg-neutral-850 px-4 py-3 rounded-xl text-xs font-bold font-label uppercase text-neutral-400"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right list column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold uppercase font-display tracking-wide text-neutral-200">
                  Dynamic Events Catalog Registry ({adminEvents.length})
                </h2>
                <p className="text-xs text-neutral-500">
                  Active events managed inside the secure Firestore system nodes.
                </p>
              </div>

              <div className="space-y-4 max-h-[690px] overflow-y-auto pr-2">
                {adminEvents.map((evt) => (
                  <div key={evt.id} className="bg-neutral-950 border border-neutral-900 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-neutral-800 transition-colors">
                    <div className="flex gap-4 items-center min-w-0">
                      <div className="w-14 h-14 rounded-xl border border-neutral-850 overflow-hidden bg-neutral-900 shrink-0">
                        <img src={evt.imageUrl} alt={evt.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 leading-tight">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[9px] uppercase font-bold tracking-widest text-[#DFFF00]">{evt.category || "EVENT"}</span>
                          <span className={`inline-block w-1.5 h-1.5 rounded-full ${evt.status === "upcoming" ? "bg-emerald-500 animate-pulse" : "bg-neutral-600"}`} />
                          <span className="text-[10px] text-neutral-500 font-mono font-bold uppercase">{evt.status}</span>
                        </div>
                        <h3 className="font-extrabold text-sm text-white truncate max-w-[280px] uppercase tracking-wide">{evt.title}</h3>
                        <p className="text-[10px] text-neutral-500 font-mono mt-0.5">{evt.dateFormatted || evt.dateStr} • {evt.venue}</p>
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => {
                          const dateObj = evt.date?.toDate ? evt.date.toDate() : new Date();
                          const offsetJson = new Date(dateObj.getTime() - dateObj.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                          setEventForm({
                            id: evt.id,
                            title: evt.title || "",
                            description: evt.description || "",
                            date: offsetJson,
                            venue: evt.venue || "",
                            category: evt.category || "HACKATHON",
                            googleSheetId: evt.googleSheetId || "",
                            imageUrl: evt.imageUrl || "",
                            status: evt.status || "upcoming"
                          });
                          setIsEditingEvent(evt.id);
                        }}
                        className="bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-white rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteEvent(evt.id)}
                        className="bg-red-950/40 hover:bg-red-950 text-red-400 border border-red-900/60 rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Team Roster Workspace */}
        {adminTab === "roster" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left form column */}
            <div className="lg:col-span-5 bg-neutral-950 p-6 rounded-2xl border border-neutral-900 space-y-6">
              <div className="border-b border-neutral-900 pb-4">
                <h2 className="text-xl font-bold uppercase font-display">
                  {isEditingTeam ? "Modify Member Document" : "Onboard Club Member"}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Drafting secure team schema nodes in database collection.
                </p>
              </div>

              <form onSubmit={handleSaveTeamMember} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Unique Member ID:</label>
                  <input 
                    type="text"
                    required
                    disabled={!!isEditingTeam}
                    value={teamForm.id}
                    placeholder="e.g. president-harshit"
                    onChange={(e) => setTeamForm(prev => ({ ...prev, id: e.target.value.toLowerCase().replace(/\s+/g, "-") }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary font-mono font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Full Name:</label>
                  <input 
                    type="text"
                    required
                    value={teamForm.name}
                    placeholder="e.g. Harshit Singh"
                    onChange={(e) => setTeamForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white placeholder-neutral-600 outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Role Classification:</label>
                    <select 
                      value={teamForm.role}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                    >
                      <option value="Faculty">Faculty Advisor</option>
                      <option value="President">President</option>
                      <option value="Vice President">Vice President</option>
                      <option value="Core Member">Core Member</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Custom Subtitle / Role Name:</label>
                    <input 
                      type="text"
                      value={teamForm.subtitle}
                      placeholder="e.g. Lead Designer"
                      onChange={(e) => setTeamForm(prev => ({ ...prev, subtitle: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Department / Branch:</label>
                    <input 
                      type="text"
                      value={teamForm.department}
                      placeholder="e.g. CSE"
                      onChange={(e) => setTeamForm(prev => ({ ...prev, department: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Order Index (Sort Weight):</label>
                    <input 
                      type="number"
                      value={teamForm.orderIndex}
                      placeholder="e.g. 1"
                      onChange={(e) => setTeamForm(prev => ({ ...prev, orderIndex: Number(e.target.value) }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Key Core Skills (Comma Separated):</label>
                  <input 
                    type="text"
                    value={teamForm.skills}
                    placeholder="e.g. Android • Full Stack • Design"
                    onChange={(e) => setTeamForm(prev => ({ ...prev, skills: e.target.value }))}
                    className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">LinkedIn profile link:</label>
                    <input 
                      type="url"
                      value={teamForm.linkedinUrl}
                      placeholder="https://linkedin.com"
                      onChange={(e) => setTeamForm(prev => ({ ...prev, linkedinUrl: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs uppercase font-bold text-neutral-400 font-label">GitHub profile link:</label>
                    <input 
                      type="url"
                      value={teamForm.githubUrl}
                      placeholder="https://github.com"
                      onChange={(e) => setTeamForm(prev => ({ ...prev, githubUrl: e.target.value }))}
                      className="w-full bg-neutral-900 border border-neutral-850 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-lime-primary font-mono"
                    />
                  </div>
                </div>

                {/* Profile Photo upload structure */}
                <div className="space-y-2">
                  <label className="block text-xs uppercase font-bold text-neutral-400 font-label">Profile Avatar Image:</label>
                  
                  <div className="flex items-center gap-4">
                    <div className="shrink-0 w-16 h-16 rounded-full border border-neutral-800 bg-neutral-900 overflow-hidden flex items-center justify-center">
                      {teamForm.imageUrl ? (
                        <img src={teamForm.imageUrl} alt="Thumbnail Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-6 h-6 text-neutral-600" />
                      )}
                    </div>
                    <div className="flex-grow space-y-1.5">
                      <input 
                        type="file"
                        accept="image/*"
                         id="team-image-file"
                        onChange={(e) => handleImageUpload(e, "team")}
                        className="hidden"
                      />
                      <label 
                        htmlFor="team-image-file"
                        className="inline-flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-850 text-white border border-neutral-800 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-all uppercase"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span>Browse Headshot file</span>
                        )}
                      </label>
                      <p className="text-[10px] text-neutral-500 truncate max-w-[200px]" title={teamForm.imageUrl}>
                        Url: {teamForm.imageUrl || "No Image Linked"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-neutral-900/60">
                  <button
                    type="submit"
                    disabled={uploadingImage}
                    className="flex-grow bg-[#DFFF00] text-black hover:bg-white py-3 px-4 rounded-xl text-xs font-black font-label uppercase tracking-widest transition-all disabled:opacity-50 text-center cursor-pointer"
                  >
                    {isEditingTeam ? "Update Roster Member" : "Save / Onboard Member"}
                  </button>
                  {isEditingTeam && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeamForm(initialTeamForm);
                        setIsEditingTeam(null);
                      }}
                      className="bg-neutral-900 hover:bg-neutral-850 px-4 py-3 rounded-xl text-xs font-bold font-label uppercase text-neutral-400"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right list column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold uppercase font-display tracking-wide text-neutral-200">
                  Live Personnel Roster List ({adminTeam.length})
                </h2>
                <p className="text-xs text-neutral-500">
                  Secure listings pulled from the live Firestore database clusters, sorted by database weight.
                </p>
              </div>

              <div className="space-y-4 max-h-[690px] overflow-y-auto pr-2">
                {adminTeam.map((member) => (
                  <div key={member.id} className="bg-neutral-950 border border-neutral-900 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-neutral-800 transition-colors">
                    <div className="flex gap-4 items-center min-w-0">
                      <div className="w-12 h-12 rounded-full border border-neutral-850 overflow-hidden bg-neutral-900 shrink-0">
                        <img src={member.imageUrl} alt={member.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 leading-tight">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[9px] uppercase font-bold tracking-widest text-[#DFFF00]">{ROLE_MAP_FROM_DB[member.role] || member.role}</span>
                          <span className="text-[10px] text-neutral-500 font-mono font-bold uppercase">Weight Index: {member.orderIndex}</span>
                        </div>
                        <h3 className="font-extrabold text-sm text-white truncate max-w-[280px] uppercase tracking-wide">{member.name}</h3>
                        <p className="text-[10px] text-neutral-500 truncate uppercase mt-0.5 max-w-[280px]">
                          {member.subtitle} • {member.department}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => {
                          setTeamForm({
                            id: member.id,
                            name: member.name || "",
                            role: ROLE_MAP_FROM_DB[member.role] || member.role,
                            subtitle: member.subtitle || "",
                            department: member.department || "",
                            linkedinUrl: member.linkedinUrl || "",
                            githubUrl: member.githubUrl || "",
                            skills: member.skills || "",
                            imageUrl: member.imageUrl || "",
                            orderIndex: member.orderIndex || 0
                          });
                          setIsEditingTeam(member.id);
                        }}
                        className="bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-white rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTeamMember(member.id)}
                        className="bg-red-950/40 hover:bg-red-950 text-red-400 border border-red-900/60 rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ==================== SCREEN: REGISTRATION COMPLIANCE GATE (UNAUTHENTICATED WALL) ==================== */
  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-20 min-h-[80vh] flex items-center justify-center">
        <div className="max-w-xl w-full bg-neutral-950 border border-neutral-900 rounded-3xl p-8 sm:p-12 shadow-2xl space-y-8 relative overflow-hidden text-center">
          
          {/* Ambient Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-lime-primary to-transparent opacity-50" />
          
          <div className="w-16 h-16 bg-[#FDF9C4]/10 rounded-full flex items-center justify-center mx-auto text-[#8C7A00] border border-[#FDF9C4]/30 animate-pulse">
            <Lock className="w-7 h-7 text-[#DFFF00]" />
          </div>

          <div className="space-y-3">
            <span className="text-[10px] uppercase font-black text-[#DFFF00] tracking-widest font-mono">
              SECURE AUTHORIZATION BARRIER
            </span>
            <h2 className="text-3xl font-black font-display text-white uppercase tracking-tight leading-tight">
              Sign In to Register
            </h2>
            <p className="text-neutral-500 text-sm leading-relaxed max-w-sm mx-auto font-sans">
              To guarantee register status data fidelity, protect system assets, and easily map registrations to personal Google Sheets, we require verified Google credentials.
            </p>
          </div>

          {/* Symmetrical Security Bulletins */}
          <div className="bg-neutral-900/60 border border-neutral-850 rounded-2xl p-4 text-left grid grid-cols-1 gap-2 mx-auto text-xs font-medium text-neutral-400">
            <div className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-lime-primary shrink-0" />
              <span>Full Name & Google profile parameters mapping</span>
            </div>
            <div className="flex items-center gap-2.5 border-t border-neutral-850/60 pt-2">
              <Check className="w-4 h-4 text-lime-primary shrink-0" />
              <span>Anti-double registration protection algorithm</span>
            </div>
            <div className="flex items-center gap-2.5 border-t border-neutral-850/60 pt-2">
              <Check className="w-4 h-4 text-lime-primary shrink-0" />
              <span>1-Click registration memory profile auto-fill caching</span>
            </div>
          </div>

          {/* Login with Google Interactive Trigger */}
          <div className="pt-2">
            <button
              onClick={onLogin}
              className="w-full bg-[#DFFF00] hover:bg-white text-black font-extrabold py-4 rounded-xl text-sm uppercase tracking-wider font-label transition-all active:scale-[0.98] shadow-lg hover:shadow-[#DFFF00]/10 flex items-center justify-center gap-3 cursor-pointer"
            >
              <LogIn className="w-5 h-5 shrink-0" />
              <span>Continue with Google</span>
            </button>
            <p className="text-[10px] text-neutral-600 mt-3 font-semibold uppercase tracking-wider font-mono">
              OAUTH CONTEXT EXPLICITLY SECURED
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-12 py-10 min-h-screen text-club-dark bg-[#FAFAFA]" id="register-root">
      
      {/* Back to events anchor */}
      <button 
        onClick={() => onNavigate("events", "upcoming")}
        className="inline-flex items-center text-sm font-bold text-neutral-600 hover:text-club-dark mb-8 transition-colors cursor-pointer group"
      >
        <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" />
        <span>Back to Events</span>
      </button>

      {existingRegistration ? (
        /* ==================== STATE: REGISTRATION CONFIRMED PASS (DUPLICATE PROTECTOR VIEW) ==================== */
        <div className="max-w-xl mx-auto bg-white border border-neutral-200 rounded-3xl p-8 sm:p-12 shadow-2xl text-center space-y-8 animate-fade-in my-8 relative">
          
          <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto text-emerald-600 border border-emerald-200">
            <CheckCircle2 className="w-12 h-12 text-emerald-600" />
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl font-black font-display text-neutral-900 uppercase tracking-tight">
              Already Registered!
            </h2>
            <p className="text-neutral-500 text-sm font-sans leading-relaxed max-w-sm mx-auto">
              You have previously secured your seat for this event. Your entrance ticket is fully validated and active.
            </p>
          </div>

          {/* Ticket Pass design */}
          <div className="bg-neutral-950 text-white rounded-3xl p-6 relative overflow-hidden border border-neutral-850 text-left space-y-6">
            {/* Ticket Cutout decorative shapes */}
            <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-[#FAFAFA] rounded-full border border-neutral-250" />
            <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-[#FAFAFA] rounded-full border border-neutral-250" />

            <div className="flex justify-between items-start border-b border-neutral-850 pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#DFFF00] font-mono tracking-wider font-bold">
                  Tech Triumphs Registry
                </span>
                <h3 className="font-extrabold text-lg font-display uppercase truncate max-w-xs block text-white mt-1">
                  {selectedEvent.title}
                </h3>
              </div>
              <Ticket className="w-6 h-6 text-[#DFFF00] shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-xs font-sans font-medium">
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Attendee</div>
                <div className="font-extrabold text-white mt-0.5 truncate uppercase">{existingRegistration.userName}</div>
              </div>
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Ticket ID</div>
                <div className="font-mono text-lime-primary font-extrabold mt-0.5 text-xs">{existingRegistration.ticketNumber}</div>
              </div>
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Roll Number</div>
                <div className="font-bold text-white mt-0.5 uppercase font-mono">{existingRegistration.rollNumber}</div>
              </div>
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Admission ID</div>
                <div className="font-bold text-white mt-0.5 uppercase font-mono truncate">{existingRegistration.admissionId}</div>
              </div>
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Branch / Sec</div>
                <div className="font-bold text-white mt-0.5 truncate uppercase">
                  {existingRegistration.branch} / {existingRegistration.section}
                </div>
              </div>
              <div>
                <div className="text-neutral-500 uppercase tracking-wider font-bold text-[10px]">Registry Status</div>
                <div className="font-bold text-[#DFFF00] mt-0.5 flex items-center gap-1 text-[10px] uppercase font-mono">
                  {existingRegistration.sheetSynced ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Synced (Sheets)</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Verified (Database)</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-neutral-850 pt-4 flex justify-between items-center text-[10px] font-mono text-neutral-400 uppercase font-black uppercase">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
                <span>{selectedEvent.dateFormatted}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
                <span>{selectedEvent.timeFormatted}</span>
              </div>
            </div>
          </div>

          {/* Connect WhatsApp CTA box */}
          <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5 flex items-center justify-between gap-4 text-left">
            <div className="space-y-1">
              <h4 className="font-extrabold text-sm text-[#0A0A0A] font-display uppercase tracking-wider">Join WhatsApp Forum</h4>
              <p className="text-xs text-neutral-500 font-sans font-medium">Coordinate with event mentor groups and track venue shifts.</p>
            </div>
            <a 
              href={links.whatsapp} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="bg-neutral-900 hover:bg-neutral-800 text-white font-extrabold p-3 rounded-lg text-xs flex items-center gap-1.5 whitespace-nowrap uppercase tracking-wider font-label"
            >
              <span>Join Now</span>
              <ArrowRight className="w-3.5 h-3.5 -rotate-45" />
            </a>
          </div>

          <button 
            onClick={() => onNavigate("events", "upcoming")}
            className="w-full bg-[#0A0A0A] hover:bg-neutral-800 text-white font-extrabold py-4 rounded-xl text-xs uppercase tracking-widest font-mono transition-all duration-200"
          >
            Go Back to Events Grid
          </button>
        </div>
      ) : (
        /* ==================== STATE: ACTIVE RECRUIT REGISTANCE FORM ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start mt-4">
          
          {/* Left Block: The Interactive Form */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black text-neutral-900 leading-tight tracking-[0.01em] uppercase font-display">
                Event<br />
                <span className="bg-[#DFFF00] text-black px-5 py-2 rounded-2xl inline-block mt-2 text-4xl sm:text-5xl lg:text-6xl">
                  Registration.
                </span>
              </h1>
              <p className="text-neutral-500 text-sm mt-3 font-medium">Verify your Google verified coordinates and finalize system mapping variables.</p>
            </div>

            {/* Google autofill indicator */}
            <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-xl flex items-center gap-3 Text-neutral-500 text-xs font-sans font-medium">
              <UserIcon className="w-5 h-5 text-neutral-400 shrink-0" />
              <span>Autofilled from verified Google Auth (Email & Name are protected).</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 pt-4">
              
              {/* Row 1: Name and Roll Num */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="fullName">
                    Full Name (Google Verified)
                  </label>
                  <input 
                    className="w-full bg-neutral-100 border border-neutral-200 rounded-xl px-4 py-3.5 text-sm outline-none text-neutral-500 cursor-not-allowed font-medium" 
                    id="fullName" 
                    name="fullName" 
                    type="text" 
                    readOnly
                    value={formData.fullName}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="rollNumber">
                    Roll Number *
                  </label>
                  <input 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark font-semibold placeholder:font-normal uppercase placeholder:lowercase" 
                    id="rollNumber" 
                    name="rollNumber" 
                    type="text" 
                    placeholder="e.g. 2101430100045"
                    value={formData.rollNumber}
                    onChange={handleChange}
                  />
                  {errors.rollNumber && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.rollNumber}</p>}
                </div>
              </div>

              {/* Row 2: Admission ID and Branch Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="admissionId">
                    Admission ID *
                  </label>
                  <input 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark font-semibold placeholder:font-normal uppercase placeholder:lowercase" 
                    id="admissionId" 
                    name="admissionId" 
                    type="text" 
                    placeholder="e.g. 21csad042"
                    value={formData.admissionId}
                    onChange={handleChange}
                  />
                  {errors.admissionId && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.admissionId}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="branch">
                    Branch *
                  </label>
                  <select 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark cursor-pointer font-bold" 
                    id="branch" 
                    name="branch" 
                    value={formData.branch}
                    onChange={handleChange}
                  >
                    <option value="">Select your branch</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Electrical Engineering">Electrical Engineering</option>
                    <option value="Mechanical Engineering">Mechanical Engineering</option>
                  </select>
                  {errors.branch && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.branch}</p>}
                </div>
              </div>

              {/* Row 3: Section and Year Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="section">
                    Section *
                  </label>
                  <select 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark cursor-pointer font-bold" 
                    id="section" 
                    name="section" 
                    value={formData.section}
                    onChange={handleChange}
                  >
                    <option value="">Select your section</option>
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                    <option value="D">Section D</option>
                  </select>
                  {errors.section && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.section}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="year">
                    Year *
                  </label>
                  <select 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark cursor-pointer font-bold" 
                    id="year" 
                    name="year"
                    value={formData.year}
                    onChange={handleChange}
                  >
                    <option value="">Select your year</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                  {errors.year && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.year}</p>}
                </div>
              </div>

              {/* Row 4: Email and Phone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="email">
                    Verified Google Email
                  </label>
                  <input 
                    className="w-full bg-neutral-100 border border-neutral-200 rounded-xl px-4 py-3.5 text-sm outline-none text-neutral-500 cursor-not-allowed font-medium" 
                    id="email" 
                    name="email" 
                    type="email" 
                    readOnly
                    value={formData.email}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-club-dark mb-2 font-label" htmlFor="phone">
                    Phone Number *
                  </label>
                  <input 
                    className="w-full bg-white border border-neutral-200 focus:border-club-dark focus:ring-1 focus:ring-club-dark rounded-xl px-4 py-3.5 text-sm outline-none transition-all text-club-dark font-semibold placeholder:font-normal" 
                    id="phone" 
                    name="phone" 
                    type="tel" 
                    placeholder="Enter your WhatsApp number"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                  {errors.phone && <p className="text-red-600 text-xs mt-1.5 font-bold">{errors.phone}</p>}
                </div>
              </div>

              {/* WhatsApp Forum Invitation Banner */}
              <div className="bg-neutral-100 border border-neutral-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 mt-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#25D366] rounded-full flex items-center justify-center text-white text-xl flex-shrink-0 shadow-sm border border-emerald-300">
                    <MessageSquare className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-club-dark text-sm leading-tight">Join WhatsApp Community</h4>
                    <p className="text-xs text-neutral-500 mt-0.5">Stay updated with event announcements and important updates.</p>
                  </div>
                </div>
                <a 
                  href={links.whatsapp} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="bg-white border border-neutral-200 px-4 py-2.5 rounded-lg text-xs font-bold text-club-dark flex items-center gap-1.5 hover:bg-neutral-50 transition-colors whitespace-nowrap shadow-sm font-label"
                >
                  <span>Join Group</span>
                  <ArrowRight className="w-3.5 h-3.5 -rotate-45" />
                </a>
              </div>

              {/* Submit CTA button */}
              <div className="pt-4">
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-club-dark hover:bg-neutral-800 text-white font-extrabold px-8 py-4 rounded-xl w-full sm:w-auto flex items-center justify-center gap-2.5 transition-all duration-200 text-sm tracking-wide font-label cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Authenticating & Mapping...</span>
                    </>
                  ) : (
                    <>
                      <span>Register for Event</span>
                      <ArrowRight className="w-4.5 h-4.5 -rotate-45" />
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>

          {/* Right Block: Sticky Sidebar presenting selected event parameters */}
          <div className="lg:col-span-5 relative lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl p-6 md:p-8 border border-neutral-200 shadow-xl space-y-6">
              
              {/* Category Badge */}
              <span className="inline-block bg-[#FDF9C4] text-[#8C7A00] text-3xs font-black px-3.5 py-1.5 rounded-full uppercase tracking-wider font-label shadow-sm">
                {selectedEvent.category}
              </span>

              {/* Event Title segment */}
              <div className="space-y-1">
                <h2 className="text-3xl font-extrabold text-club-dark font-display">
                  {selectedEvent.title}
                </h2>
                <p className="text-neutral-500 font-medium text-sm font-label uppercase tracking-wide">
                  {selectedEvent.category.toLowerCase()} forum
                </p>
              </div>

              {/* Decorative Event Hero Badge Block */}
              <div className="rounded-xl overflow-hidden relative bg-club-dark h-48 w-full flex items-center px-6 text-white bg-gradient-to-tr from-club-dark to-neutral-900 border border-neutral-800 shadow-inner">
                <div className="space-y-1 relative z-10 leading-tight">
                  <div className="font-black text-2.5xl uppercase font-display leading-[0.95]">
                    {selectedEvent.title.split(" ").map((w, index) => (
                      <span key={w + index} className="block">
                        {w === "2026" ? <span className="text-[#DFFF00]">{w}</span> : w}
                      </span>
                    ))}
                  </div>
                </div>
                
                {/* Visual Accent shapes on Right */}
                <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-20 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-lime-primary via-club-dark to-club-dark" />
                <div className="absolute top-2 right-2 w-8 h-8 rounded-full border border-lime-primary/30" />
                <div className="absolute bottom-4 right-8 w-16 h-16 rounded-full border-2 border-lime-primary/20" />
              </div>

              {/* Information Row Meta items list */}
              <div className="space-y-4 border-y border-neutral-100 py-5 text-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-neutral-500">
                    <Calendar className="w-5 h-5 text-neutral-400 shrink-0" />
                    <span className="font-semibold font-label">Date</span>
                  </div>
                  <span className="text-club-dark font-bold font-sans">{selectedEvent.dateFormatted}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-neutral-500">
                    <Clock className="w-5 h-5 text-neutral-400 shrink-0" />
                    <span className="font-semibold font-label">Time</span>
                  </div>
                  <span className="text-club-dark font-bold font-sans">{selectedEvent.timeFormatted}</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-neutral-500">
                    <MapPin className="w-5 h-5 text-neutral-400 shrink-0" />
                    <span className="font-semibold font-label">Venue</span>
                  </div>
                  <span className="text-club-dark font-bold font-sans truncate pr-2">{selectedEvent.venue}</span>
                </div>
              </div>

              {/* Event highlight segments */}
              <div className="space-y-2">
                <h3 className="font-extrabold text-club-dark text-sm uppercase tracking-wide font-label">
                  About Event
                </h3>
                <p className="text-neutral-500 text-sm leading-relaxed font-sans mt-1">
                  Connect with peer mentors, build high-stakes components, and learn standard engineering processes. Open invitation to all club trainees.
                </p>
              </div>

              {/* Highlight Cards */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-xl flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-club-dark shrink-0">
                    <Trophy className="w-4 h-4 text-club-dark" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-club-dark font-label">Winners</h4>
                    <p className="text-[10px] text-neutral-400 mt-0.5">Certificate & Medals</p>
                  </div>
                </div>
                
                <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-xl flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-club-dark shrink-0">
                    <Award className="w-4 h-4 text-club-dark" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-club-dark font-label">Certificate</h4>
                    <p className="text-[10px] text-neutral-400 mt-0.5">For All Trainees</p>
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>
      )}

    </div>
  );
}
