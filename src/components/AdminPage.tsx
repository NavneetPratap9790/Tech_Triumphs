import React, { useState, useEffect } from "react";
import { 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Edit, 
  FileSpreadsheet, 
  Calendar, 
  Clock, 
  MapPin, 
  Image as ImageIcon, 
  User as UserIcon, 
  Link, 
  Briefcase, 
  Github, 
  Linkedin, 
  RefreshCw, 
  Loader2, 
  ArrowLeft,
  ChevronRight,
  BookOpen,
  Users,
  CheckCircle2,
  XCircle,
  ShieldAlert
} from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";
import { db, handleFirestoreError } from "../firebase";
import { 
  collection, 
  getDocs, 
  setDoc, 
  doc, 
  deleteDoc, 
  Timestamp, 
  query, 
  orderBy,
  getDoc
} from "firebase/firestore";
import { fetchEvents, fetchTeam, uploadImage, ROLE_MAP_TO_DB, ROLE_MAP_FROM_DB } from "../services/dbService";

interface AdminPageProps {
  onNavigate: (view: string, extra?: string) => void;
  user: FirebaseUser | null;
  onLogin: () => void;
}

export function AdminPage({ onNavigate, user, onLogin }: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<"events" | "roster" | "sheet-tracker" | "permissions">("events");
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // RBAC State setup
  const [userRole, setUserRole] = useState<"super_admin" | "admin" | "manager" | "none">("none");
  const [checkingRole, setCheckingRole] = useState<boolean>(true);
  const [rolesList, setRolesList] = useState<any[]>([]);

  // Permissions Tab Form States
  const [permEmail, setPermEmail] = useState<string>("");
  const [permRole, setPermRole] = useState<"admin" | "manager">("manager");

  // Live database data arrays
  const [eventsList, setEventsList] = useState<any[]>([]);
  const [teamList, setTeamList] = useState<any[]>([]);

  // Image Upload progress state
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);

  // Form states - Events
  const [eventForm, setEventForm] = useState({
    id: "",
    title: "",
    description: "",
    date: "",
    time: "",
    venue: "",
    category: "HACKATHON",
    imageUrl: "",
    googleSheetUrl: ""
  });
  const [isEditingEventId, setIsEditingEventId] = useState<string | null>(null);

  // Form states - Roster Team
  const [teamForm, setTeamForm] = useState({
    id: "",
    name: "",
    role: "CORE MEMBER",
    department: "",
    linkedinUrl: "",
    githubUrl: "",
    skills: "",
    imageUrl: ""
  });
  const [isEditingTeamId, setIsEditingTeamId] = useState<string | null>(null);

  // Load everything on mount or user status change
  const loadData = async () => {
    if (!user) {
      setLoading(false);
      setCheckingRole(false);
      return;
    }

    setLoading(true);
    setCheckingRole(true);

    try {
      // 1. Determine logged-in user's role
      let activeRole: "super_admin" | "admin" | "manager" | "none" = "none";

      if (user.email === "a2023cs9790@imsec.ac.in") {
        activeRole = "super_admin";
      } else {
        try {
          const roleDocRef = doc(db, "roles", user.email || "");
          const docSnap = await getDoc(roleDocRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.status === "active") {
              activeRole = data.role as any;
            }
          }
        } catch (roleErr) {
          console.warn("Failed to query role doc from Firestore (offline fallback or unconfigured project):", roleErr);
        }
      }

      setUserRole(activeRole);

      if (activeRole === "none") {
        setLoading(false);
        setCheckingRole(false);
        return;
      }

      // 2. Load all raw events from firestore
      const eventsRef = collection(db, "events");
      const qEvents = query(eventsRef, orderBy("date", "asc"));
      const evSnapshot = await getDocs(qEvents);
      const evs: any[] = [];
      evSnapshot.forEach(docSnap => {
        evs.push({ id: docSnap.id, ...docSnap.data() });
      });
      setEventsList(evs);

      // 3. Load all team members
      const teamRef = collection(db, "team");
      const teamSnapshot = await getDocs(teamRef);
      const members: any[] = [];
      teamSnapshot.forEach(docSnap => {
        members.push({ id: docSnap.id, ...docSnap.data() });
      });
      setTeamList(members);

      // 4. Load roles list if authorized (super_admin or admin)
      if (activeRole === "super_admin" || activeRole === "admin") {
        try {
          const rolesRef = collection(db, "roles");
          const rolesSnap = await getDocs(rolesRef);
          const rolesData: any[] = [];
          rolesSnap.forEach(docSnap => {
            rolesData.push({ id: docSnap.id, ...docSnap.data() });
          });
          setRolesList(rolesData);
        } catch (rolesErr) {
          console.warn("Roles collection read blocked or empty:", rolesErr);
        }
      }

    } catch (err: any) {
      if (err instanceof Error && err.message.includes("Timeout (3s)")) {
        console.warn("Timeout waiting for Firestore connection in admin load. Utilizing offline mode gracefully.");
      } else {
        console.error("Failed to load admin lists:", err);
      }
    } finally {
      setLoading(false);
      setCheckingRole(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadData();
    } else {
      setLoading(false);
      setCheckingRole(false);
    }
  }, [user]);

  // Manage Role Submissions
  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permEmail.trim() || !permEmail.includes("@")) {
      alert("Please provide a valid email address.");
      return;
    }

    const emailKey = permEmail.trim().toLowerCase();

    // Prevent overriding the primary super admin
    if (emailKey === "a2023cs9790@imsec.ac.in") {
      alert("Cannot modify permissions for the Primary Super Admin.");
      return;
    }

    setActionLoading(true);
    try {
      if (userRole === "super_admin") {
        // Direct assignment (active)
        await setDoc(doc(db, "roles", emailKey), {
          email: emailKey,
          role: permRole,
          status: "active",
          assignedBy: user?.email || "Primary Super Admin",
          assignedAt: Timestamp.now()
        });
        alert(`Successfully assigned role ${permRole.toUpperCase()} to ${emailKey}!`);
      } else if (userRole === "admin") {
        // Needs OK / approval from Primary Admin (saved as pending)
        await setDoc(doc(db, "roles", emailKey), {
          email: emailKey,
          role: permRole,
          status: "pending",
          assignedBy: user?.email || "Co-Admin",
          assignedAt: Timestamp.now()
        });
        alert(`Request to assign ${permRole.toUpperCase()} to ${emailKey} has been submitted for Primary Super Admin approval.`);
      } else {
        alert("Permission Denied: Managers cannot assign roles.");
      }
      setPermEmail("");
      await loadData();
    } catch (err: any) {
      alert(`Role assignment failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveRole = async (emailKey: string) => {
    if (userRole !== "super_admin") {
      alert("Permission Denied: Only the Primary Super Admin can approve roles.");
      return;
    }
    setActionLoading(true);
    try {
      const roleRef = doc(db, "roles", emailKey);
      await setDoc(roleRef, {
        status: "active"
      }, { merge: true });
      alert(`Approved ${emailKey} as an active user!`);
      await loadData();
    } catch (err: any) {
      alert(`Approval failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectRole = async (emailKey: string) => {
    if (userRole !== "super_admin") {
      alert("Permission Denied: Only the Primary Super Admin can reject roles.");
      return;
    }
    if (!window.confirm(`Are you sure you want to decline/remove the permissions request for ${emailKey}?`)) return;
    setActionLoading(true);
    try {
      await deleteDoc(doc(db, "roles", emailKey));
      alert(`Removed entry for ${emailKey}.`);
      await loadData();
    } catch (err: any) {
      alert(`Deletion failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Extract Sheet ID from URL helper
  const extractSpreadsheetId = (urlOrId: string): string => {
    const match = urlOrId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : urlOrId.trim();
  };

  // File picker handler to directly upload to Firebase Storage
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>, target: "event" | "team") => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const storagePath = target === "event" 
        ? `events/${Date.now()}_${file.name}` 
        : `team/${Date.now()}_${file.name}`;
      const url = await uploadImage(storagePath, file);
      if (target === "event") {
        setEventForm(prev => ({ ...prev, imageUrl: url }));
      } else {
        setTeamForm(prev => ({ ...prev, imageUrl: url }));
      }
    } catch (err: any) {
      alert(`Image storage upload failed: ${err.message}`);
    } finally {
      setUploadingImage(false);
    }
  };

  // Handle Event submission
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title) {
      alert("Please provide at least a Title for the event.");
      return;
    }

    setActionLoading(true);
    try {
      const docId = isEditingEventId || eventForm.id.trim() || `event-${Date.now()}`;
      
      // Build proper firebase timestamp from date and time strings
      // Default to today if date picker is blank
      let combDateString = eventForm.date || new Date().toISOString().split("T")[0];
      let combTimeString = eventForm.time || "10:00";
      const combDate = new Date(`${combDateString}T${combTimeString}`);
      const finalTimestamp = isNaN(combDate.getTime()) ? Timestamp.now() : Timestamp.fromDate(combDate);

      const sheetId = extractSpreadsheetId(eventForm.googleSheetUrl);

      const payload = {
        id: docId,
        title: eventForm.title.trim(),
        description: eventForm.description.trim(),
        date: finalTimestamp,
        venue: eventForm.venue.trim() || "Main Campus Audis",
        category: eventForm.category,
        imageUrl: eventForm.imageUrl || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&q=80&w=600",
        googleSheetId: sheetId,
        googleSheetUrl: eventForm.googleSheetUrl.trim(),
        status: "upcoming",
        createdAt: Timestamp.now()
      };

      await setDoc(doc(db, "events", docId), payload);
      alert("Event saved & stored securely into Firebase configuration.");
      
      // Clear event form
      setEventForm({
        id: "",
        title: "",
        description: "",
        date: "",
        time: "",
        venue: "",
        category: "HACKATHON",
        imageUrl: "",
        googleSheetUrl: ""
      });
      setIsEditingEventId(null);
      await loadData();
    } catch (err: any) {
      alert(`Operation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Populate form for editing event
  const startEditEvent = (ev: any) => {
    setIsEditingEventId(ev.id);
    let dateStr = "";
    let timeStr = "";
    if (ev.date) {
      const d = ev.date.toDate ? ev.date.toDate() : new Date(ev.date);
      dateStr = d.toISOString().split("T")[0];
      timeStr = d.toTimeString().substring(0, 5);
    }
    setEventForm({
      id: ev.id,
      title: ev.title || "",
      description: ev.description || "",
      date: dateStr,
      time: timeStr,
      venue: ev.venue || "",
      category: ev.category || "HACKATHON",
      imageUrl: ev.imageUrl || "",
      googleSheetUrl: ev.googleSheetUrl || ev.googleSheetId || ""
    });
  };

  // Delete event
  const handleDeleteEvent = async (id: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this event? This action is irreversible.")) return;
    setActionLoading(true);
    try {
      await deleteDoc(doc(db, "events", id));
      alert("Event deleted successfully from live Firestore.");
      await loadData();
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Roster/Team submission
  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamForm.name) {
      alert("Please enter a name for the member.");
      return;
    }

    const isExecutiveRole = teamForm.role === "FACULTY" || teamForm.role === "PRESIDENT" || teamForm.role === "VICE PRESIDENT";
    if (userRole === "manager" && isExecutiveRole) {
      alert("Permission Denied: Managers can only induct and manage Core Members, Design Leads, or Web Operations Leads.");
      return;
    }

    setActionLoading(true);
    try {
      const docId = isEditingTeamId || teamForm.id.trim() || `member-${Date.now()}`;
      
      // Normal database mapping for roles to store correctly ("Faculty", "President", etc.)
      const dbRole = ROLE_MAP_TO_DB[teamForm.role] || "Core Member";

      const payload = {
        id: docId,
        name: teamForm.name.trim(),
        role: dbRole,
        subtitle: teamForm.role, // Display subtitle of exact match
        department: teamForm.department.trim() || "Computer Engineering",
        linkedinUrl: teamForm.linkedinUrl.trim() || "https://linkedin.com",
        githubUrl: teamForm.githubUrl.trim() || "https://github.com",
        skills: teamForm.skills.trim() || "Python • React • CSS",
        imageUrl: teamForm.imageUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150",
        orderIndex: isEditingTeamId ? 0 : teamList.length
      };

      await setDoc(doc(db, "team", docId), payload);
      alert("Team member saved securely to live club data.");
      
      // Clear form
      setTeamForm({
        id: "",
        name: "",
        role: "CORE MEMBER",
        department: "",
        linkedinUrl: "",
        githubUrl: "",
        skills: "",
        imageUrl: ""
      });
      setIsEditingTeamId(null);
      await loadData();
    } catch (err: any) {
      alert(`Operation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Populate form for editing team member
  const startEditTeam = (m: any) => {
    const isExec = m.role === "Faculty" || m.role === "President" || m.role === "Vice President";
    if (userRole === "manager" && isExec) {
      alert("Permission Denied: Managers cannot modify Executive/Faculty roles.");
      return;
    }
    setIsEditingTeamId(m.id);
    const capsRole = ROLE_MAP_FROM_DB[m.role] || m.role;
    setTeamForm({
      id: m.id,
      name: m.name || "",
      role: capsRole,
      department: m.department || "",
      linkedinUrl: m.linkedinUrl || "",
      githubUrl: m.githubUrl || "",
      skills: m.skills || "",
      imageUrl: m.imageUrl || m.avatarUrl || ""
    });
  };

  // Delete team member
  const handleDeleteTeam = async (id: string, memberRole?: string) => {
    const isExec = memberRole === "Faculty" || memberRole === "President" || memberRole === "Vice President";
    if (userRole === "manager" && isExec) {
      alert("Permission Denied: Managers cannot modify Executive/Faculty roles.");
      return;
    }
    if (!window.confirm("Permanently drop this member from Tech Triumphs?")) return;
    setActionLoading(true);
    try {
      await deleteDoc(doc(db, "team", id));
      alert("Team member removed successfully from live Firestore.");
      await loadData();
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-12 py-12 min-h-screen">
      
      {/* Header and Branding line */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-neutral-900 mb-10">
        <div>
          <div className="flex items-center gap-1.5 text-lime-primary text-xs font-bold tracking-widest uppercase mb-1">
            <ShieldCheck className="w-4.5 h-4.5 text-lime-primary animate-pulse" />
            <span>Club Administration Engine</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black uppercase font-display leading-[0.9] tracking-tight">
            CONSOLE <span className="text-transparent bg-clip-text bg-gradient-to-r from-lime-primary to-emerald-400">DASHBOARD</span>
          </h1>
        </div>
        <div className="bg-neutral-950 border border-neutral-900 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-lime-primary/10 border border-lime-primary/30 flex items-center justify-center">
            <UserIcon className="w-5 h-5 text-lime-primary" />
          </div>
          <div className="text-xs">
            <p className="font-extrabold font-mono text-neutral-400">AUTHORIZED ACCESS ONLY</p>
            <p className="text-[10px] text-lime-primary mt-0.5 font-mono truncate max-w-[170px]">
              {user ? user.email : "Not Authenticated"}
            </p>
          </div>
        </div>
      </div>

      {/* ==================== LOADING & VERIFICATION WALL ==================== */}
      {loading || checkingRole ? (
        <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
          <Loader2 className="w-10 h-10 text-lime-primary animate-spin" />
          <p className="text-xs font-mono text-neutral-400 uppercase tracking-widest animate-pulse">
            Verifying Security Clearence and Access Role...
          </p>
        </div>
      ) : !user ? (
        <div className="bg-[#111111] border border-neutral-800 rounded-3xl p-10 py-16 text-center max-w-xl mx-auto my-12 shadow-2xl">
          <ShieldCheck className="w-16 h-16 text-yellow-500/70 mx-auto mb-6 animate-pulse" />
          <h2 className="text-2xl font-extrabold uppercase font-display text-white tracking-wide">
            Supervisor Verification Required
          </h2>
          <p className="text-sm text-neutral-400 mt-3 leading-relaxed">
            Administrative privileges require a verified Google login handshake. Connect with your official supervisor account to configure spreadsheets, schedule events, and edit rosters.
          </p>
          <button 
            type="button" 
            onClick={onLogin}
            className="mt-8 bg-lime-primary hover:bg-white text-black font-extrabold text-xs uppercase tracking-widest py-4 px-8 rounded-xl transition-all font-label flex items-center gap-3 justify-center mx-auto cursor-pointer shadow-lg shadow-lime-primary/20"
          >
            <span>Sign In with Google</span>
          </button>
        </div>
      ) : userRole === "none" ? (
        <div className="bg-[#111111] border border-neutral-800 rounded-3xl p-10 py-16 text-center max-w-xl mx-auto my-12 shadow-2xl">
          <ShieldAlert className="w-16 h-16 text-red-500/80 mx-auto mb-6" />
          <h2 className="text-2xl font-extrabold uppercase font-display text-white tracking-wide">
            Access Verification Failed
          </h2>
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-xs font-mono my-4 space-y-1">
            <p className="font-black">LOGGED USER: {user.email}</p>
            <p>CRITICAL EXCEPTION: Permission Insufficient</p>
          </div>
          <p className="text-sm text-neutral-400 leading-relaxed mt-2">
            You have authenticated successfully, but this account is not in the staff configuration whitelist. To perform updates, please log in with a whitelisted Admin or Manager email.
          </p>
          <div className="flex gap-4 justify-center mt-8">
            <button 
              type="button" 
              onClick={() => onNavigate("home")} 
              className="border border-neutral-700 text-neutral-400 hover:text-white bg-transparent py-3 px-6 rounded-xl transition-all font-label text-xs uppercase cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      ) : (
        /* ==================== AUTHORIZED ADMINISTRATOR BOARD ==================== */
        <div className="space-y-8 animate-fade-in">
          
          {/* Main Controls - Tab Selector */}
          <div className="flex items-center gap-2 bg-neutral-950 p-1.5 rounded-2xl border border-neutral-900 max-w-2xl relative flex-wrap md:flex-nowrap">
            <button 
              type="button"
              onClick={() => setActiveTab("events")}
              className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer font-label min-w-[120px] ${
                activeTab === "events" 
                  ? "bg-lime-primary text-black font-black shadow-md shadow-lime-primary/10" 
                  : "text-neutral-400 hover:text-white bg-transparent"
              }`}
            >
              Events Manager
            </button>
            <button 
              type="button"
              onClick={() => setActiveTab("roster")}
              className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer font-label min-w-[120px] ${
                activeTab === "roster" 
                  ? "bg-lime-primary text-black font-black shadow-md shadow-lime-primary/10" 
                  : "text-neutral-400 hover:text-white bg-transparent"
              }`}
            >
              Team Roster
            </button>
            {(userRole === "super_admin" || userRole === "admin") && (
              <>
                <button 
                  type="button"
                  onClick={() => setActiveTab("sheet-tracker")}
                  className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer font-label min-w-[120px] ${
                    activeTab === "sheet-tracker" 
                      ? "bg-lime-primary text-black font-black shadow-md shadow-lime-primary/10" 
                      : "text-neutral-400 hover:text-white bg-transparent"
                  }`}
                >
                  Registered Sheets
                </button>
                <button 
                  type="button"
                  onClick={() => setActiveTab("permissions")}
                  className={`flex-1 py-3 px-4 text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer font-label min-w-[120px] ${
                    activeTab === "permissions" 
                      ? "bg-lime-primary text-black font-black shadow-md shadow-lime-primary/10" 
                      : "text-neutral-400 hover:text-white bg-transparent"
                  }`}
                >
                  Permissions Panel
                </button>
              </>
            )}
          </div>

          {/* ========================================================= */}
          {/* TAB A: EVENTS MANAGER */}
          {/* ========================================================= */}
          {activeTab === "events" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              
              {/* Event Creator Form */}
              <div className="lg:col-span-5 bg-neutral-950 border border-neutral-900 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl relative">
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold uppercase font-display text-white">
                    {isEditingEventId ? "Modify Event Info" : "Create New Event"}
                  </h2>
                  <p className="text-xs text-neutral-500 font-sans">
                    Fill in the form to post an active upcoming event. Passed events automatically move to the archive timeline based on time settings.
                  </p>
                </div>

                <form onSubmit={handleSaveEvent} className="space-y-4">
                  {/* Title */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Event Heading/Title</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. AI Hackathon 2026"
                      value={eventForm.title}
                      onChange={(e) => setEventForm(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* Manual ID (Only active when creating) */}
                  {!isEditingEventId && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Unique Event ID / Slug</label>
                      <input 
                        type="text"
                        placeholder="e.g. event-ai-hackathon (will auto-generate if blank)"
                        value={eventForm.id}
                        onChange={(e) => setEventForm(prev => ({ ...prev, id: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs font-mono text-neutral-300 focus:outline-none focus:border-lime-primary transition-all"
                      />
                    </div>
                  )}

                  {/* Description */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Detailed Description</label>
                    <textarea 
                      required
                      placeholder="Give a clear bio or timeline for the registration..."
                      rows={3}
                      value={eventForm.description}
                      onChange={(e) => setEventForm(prev => ({ ...prev, description: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* Event Category Selector */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Category Badge Choice</label>
                    <select 
                      value={eventForm.category}
                      onChange={(e) => setEventForm(prev => ({ ...prev, category: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all"
                    >
                      <option value="HACKATHON">HACKATHON</option>
                      <option value="WORKSHOP">WORKSHOP</option>
                      <option value="COMPETITION">COMPETITION</option>
                      <option value="DESIGN">DESIGN</option>
                      <option value="TECH STUDY">TECH STUDY</option>
                    </select>
                  </div>

                  {/* Date and Time Pickers in double columns */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Date</label>
                      <input 
                        type="date"
                        required
                        value={eventForm.date}
                        onChange={(e) => setEventForm(prev => ({ ...prev, date: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-lime-primary transition-all font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Time</label>
                      <input 
                        type="time"
                        required
                        value={eventForm.time}
                        onChange={(e) => setEventForm(prev => ({ ...prev, time: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-lime-primary transition-all font-mono"
                      />
                    </div>
                  </div>

                  {/* Venue */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Venue / Location</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Main Auditorium, Block A"
                      value={eventForm.venue}
                      onChange={(e) => setEventForm(prev => ({ ...prev, venue: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* Google Sheets Registration Link */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-lime-primary font-label flex items-center gap-1">
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                      <span>Google Sheets Registration URL</span>
                    </label>
                    <input 
                      type="url"
                      placeholder="e.g. https://docs.google.com/spreadsheets/d/your-id-here"
                      value={eventForm.googleSheetUrl}
                      onChange={(e) => setEventForm(prev => ({ ...prev, googleSheetUrl: e.target.value }))}
                      className="w-full bg-[#111] border border-emerald-900/40 rounded-xl px-4 py-3 text-xs font-mono text-emerald-200 placeholder:text-neutral-600 focus:outline-none focus:border-emerald-500 transition-all"
                    />
                  </div>

                  {/* Image input system (Supports direct link URL or File Upload) */}
                  <div className="space-y-2 pt-2 border-t border-neutral-900">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Event Banner Image</label>
                    <div className="space-y-2">
                      <input 
                        type="url"
                        placeholder="Or paste an online secure image URL string..."
                        value={eventForm.imageUrl}
                        onChange={(e) => setEventForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs text-neutral-300 font-sans focus:outline-none focus:border-lime-primary transition-all"
                      />
                      <div className="bg-[#111] border-2 border-dashed border-neutral-800 hover:border-neutral-700 rounded-xl p-3 text-center transition-all relative">
                        <input 
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFileChange(e, "event")}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        <div className="flex items-center justify-center gap-2 text-xs text-neutral-400">
                          {uploadingImage ? (
                            <>
                              <Loader2 className="w-4 h-4 text-lime-primary animate-spin" />
                              <span>Uploading to Cloud Storage...</span>
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-4 h-4 text-lime-primary" />
                              <span>Upload direct files instead</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Submit triggers */}
                  <div className="flex gap-3 pt-4">
                    <button 
                      type="submit"
                      disabled={actionLoading || uploadingImage}
                      className="flex-1 bg-lime-primary hover:bg-[#DFFF00]/90 text-club-dark font-extrabold text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {actionLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>{isEditingEventId ? "Save Modifications" : "Create Event"}</span>
                    </button>
                    {isEditingEventId && (
                      <button 
                        type="button"
                        onClick={() => {
                          setIsEditingEventId(null);
                          setEventForm({
                            id: "",
                            title: "",
                            description: "",
                            date: "",
                            time: "",
                            venue: "",
                            category: "HACKATHON",
                            imageUrl: "",
                            googleSheetUrl: ""
                          });
                        }}
                        className="border border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-white px-4 rounded-xl text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Event Manager List View */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                  <h2 className="text-sm font-extrabold uppercase font-label text-neutral-400">Live Active Event Nodes</h2>
                  <span className="text-xs font-mono text-neutral-600 font-bold">{eventsList.length} Active Docs</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[800px] overflow-y-auto pr-1">
                  {eventsList.map((ev) => {
                    const parsedDate = ev.date && ev.date.toDate ? ev.date.toDate() : new Date(ev.date || "");
                    const isPassed = parsedDate.getTime() < Date.now();
                    return (
                      <div key={ev.id} className="bg-neutral-950 border border-neutral-900 rounded-2xl p-4 flex flex-col justify-between space-y-4 hover:border-neutral-800 transition-all group relative overflow-hidden">
                        
                        {/* Event details card */}
                        <div className="space-y-3">
                          <div className="flex items-start justify-between">
                            <span className={`text-[9px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-md border ${
                              isPassed 
                                ? "border-zinc-800 text-zinc-500 bg-zinc-950/40" 
                                : "border-lime-primary/20 text-lime-primary bg-lime-primary/5"
                            }`}>
                              {ev.category || "EVENT"}
                            </span>
                            <span className="text-[10px] font-mono text-neutral-500 font-black">{ev.id}</span>
                          </div>

                          <div className="space-y-1">
                            <h3 className="font-extrabold text-sm uppercase text-white font-display tracking-wide line-clamp-1 group-hover:text-lime-primary transition-colors">
                              {ev.title}
                            </h3>
                            <p className="text-xs text-neutral-500 line-clamp-2 leading-relaxed">
                              {ev.description}
                            </p>
                          </div>

                          <div className="space-y-1 pt-1.5 border-t border-neutral-900/60 font-mono text-[10px] text-neutral-400">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-neutral-500" />
                              <span>{parsedDate.toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                              {isPassed && <span className="text-red-400 text-[9px] uppercase font-black shrink-0 font-sans ml-1">• Passed</span>}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-neutral-500" />
                              <span className="truncate">{ev.venue}</span>
                            </div>
                            {ev.googleSheetId && (
                              <div className="flex items-center gap-1.5 text-emerald-400 truncate">
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span className="truncate">Connected Sheet URL ({ev.googleSheetId.substring(0, 6)}...)</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Event actions */}
                        <div className="flex gap-2 pt-2 border-t border-neutral-900">
                          <button 
                            type="button"
                            onClick={() => startEditEvent(ev)}
                            className="flex-1 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-300 font-bold hover:text-white text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Modify</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="p-2 rounded-lg bg-red-950/10 hover:bg-red-950/30 border border-red-900/20 hover:border-red-500/30 text-red-400 text-xs transition-all cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {eventsList.length === 0 && (
                    <div className="col-span-2 text-center p-12 bg-neutral-950 border border-neutral-900 rounded-2xl text-neutral-500 font-mono text-xs">
                      No live events posted yet. Try scheduling one above.
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* TAB B: TEAM ROSTER */}
          {/* ========================================================= */}
          {activeTab === "roster" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              
              {/* Roster form */}
              <div className="lg:col-span-5 bg-neutral-950 border border-neutral-900 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl relative">
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold uppercase font-display text-white">
                    {isEditingTeamId ? "Edit Core Member" : "Induct New Member"}
                  </h2>
                  <p className="text-xs text-neutral-500 font-sans">
                    Configure the roles, branches, and bio links. Inducted members feed directly into our multi-tiered grid layouts on the Active Team page.
                  </p>
                </div>

                <form onSubmit={handleSaveTeam} className="space-y-4">
                  
                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Full Name</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Prof. Rohit Sharma, Aditi Verma"
                      value={teamForm.name}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary focus:ring-1 focus:ring-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* Member ID */}
                  {!isEditingTeamId && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Unique Member ID (No spaces)</label>
                      <input 
                        type="text"
                        placeholder="e.g. member-aditi-verma (will auto-generate if blank)"
                        value={teamForm.id}
                        onChange={(e) => setTeamForm(prev => ({ ...prev, id: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs font-mono text-neutral-300 focus:outline-none focus:border-lime-primary transition-all"
                      />
                    </div>
                  )}

                  {/* Title / Role */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Hierarchical Title / Role Selector</label>
                    <select 
                      value={teamForm.role}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                    >
                      <option value="FACULTY">FACULTY ADVISOR (Tier 1)</option>
                      <option value="PRESIDENT">PRESIDENT (Tier 1)</option>
                      <option value="VICE PRESIDENT">VICE PRESIDENT (Tier 2)</option>
                      <option value="CORE MEMBER">CORE MEMBER (Tier 3)</option>
                      <option value="DESIGN LEAD">DESIGN LEAD (Tier 3)</option>
                      <option value="WEB OPERATIONS LEAD">WEB OPERATIONS LEAD (Tier 3)</option>
                    </select>
                  </div>

                  {/* Branch / Department */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Branch / Department</label>
                    <input 
                      type="text"
                      placeholder="e.g. Computer Science, Information Technology"
                      value={teamForm.department}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, department: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* Detailed Description / Bio Tagline */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Brief Description / Bio / Skills</label>
                    <input 
                      type="text"
                      placeholder="e.g. Next.js • Tailwind CSS • Cloud Architecture"
                      value={teamForm.skills}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, skills: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                    />
                  </div>

                  {/* LinkedIn Profile */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">LinkedIn Profile URL</label>
                    <input 
                      type="url"
                      placeholder="e.g. https://linkedin.com/in/username"
                      value={teamForm.linkedinUrl}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, linkedinUrl: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs font-mono text-neutral-300 focus:outline-none focus:border-lime-primary transition-all"
                    />
                  </div>

                  {/* GitHub Profile */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Github Profile URL</label>
                    <input 
                      type="url"
                      placeholder="e.g. https://github.com/username"
                      value={teamForm.githubUrl}
                      onChange={(e) => setTeamForm(prev => ({ ...prev, githubUrl: e.target.value }))}
                      className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs font-mono text-neutral-300 focus:outline-none focus:border-lime-primary transition-all"
                    />
                  </div>

                  {/* Picture Avatar image string or direct upload */}
                  <div className="space-y-2 pt-2 border-t border-neutral-900">
                    <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Avatar Profile Image</label>
                    <div className="space-y-2">
                      <input 
                        type="url"
                        placeholder="Paste online secure image url..."
                        value={teamForm.imageUrl}
                        onChange={(e) => setTeamForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-xs text-neutral-300 font-sans focus:outline-none focus:border-lime-primary transition-all"
                      />
                      <div className="bg-[#111] border-2 border-dashed border-neutral-800 hover:border-neutral-700 rounded-xl p-3 text-center transition-all relative">
                        <input 
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFileChange(e, "team")}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        <div className="flex items-center justify-center gap-2 text-xs text-neutral-400">
                          {uploadingImage ? (
                            <>
                              <Loader2 className="w-4 h-4 text-lime-primary animate-spin" />
                              <span>Uploading to Cloud Storage...</span>
                            </>
                          ) : (
                            <>
                              <UserIcon className="w-4 h-4 text-lime-primary" />
                              <span>Upload direct avatar file</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Submit triggers */}
                  <div className="flex gap-3 pt-4">
                    <button 
                      type="submit"
                      disabled={actionLoading || uploadingImage}
                      className="flex-1 bg-lime-primary hover:bg-[#DFFF00]/90 text-club-dark font-extrabold text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {actionLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>{isEditingTeamId ? "Save Core Member" : "Induct Member"}</span>
                    </button>
                    {isEditingTeamId && (
                      <button 
                        type="button"
                        onClick={() => {
                          setIsEditingTeamId(null);
                          setTeamForm({
                            id: "",
                            name: "",
                            role: "CORE MEMBER",
                            department: "",
                            linkedinUrl: "",
                            githubUrl: "",
                            skills: "",
                            imageUrl: ""
                          });
                        }}
                        className="border border-neutral-800 hover:bg-neutral-900 text-neutral-400 hover:text-white px-4 rounded-xl text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Roster nodes view */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                  <h2 className="text-sm font-extrabold uppercase font-label text-neutral-400">Live Active Team Roster Nodes</h2>
                  <span className="text-xs font-mono text-neutral-600 font-bold">{teamList.length} Inductions</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[800px] overflow-y-auto pr-1">
                  {teamList.map((m) => {
                    const cleanDisplayRole = ROLE_MAP_FROM_DB[m.role] || m.role;
                    return (
                      <div key={m.id} className="bg-neutral-950 border border-neutral-900 rounded-2xl p-4 flex gap-4 hover:border-neutral-800 transition-all group relative overflow-hidden">
                        
                        <img 
                          src={m.imageUrl || m.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150"} 
                          alt={m.name} 
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-full border border-neutral-800 object-cover shrink-0"
                        />
                        
                        <div className="flex-grow min-w-0 space-y-2 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-extrabold text-sm text-white group-hover:text-lime-primary transition-colors truncate font-display uppercase tracking-wide">
                                {m.name}
                              </h3>
                              <span className="text-[9px] font-mono text-neutral-600 font-bold uppercase shrink-0">{m.id}</span>
                            </div>
                            <p className="text-[10px] text-lime-primary font-black uppercase tracking-widest mt-0.5">
                              {cleanDisplayRole}
                            </p>
                            <p className="text-[10px] text-neutral-500 font-mono mt-1 font-bold">{m.department}</p>
                            <p className="text-xs text-neutral-400 mt-2 line-clamp-2 leading-snug">{m.skills}</p>
                          </div>

                          <div className="flex items-center gap-3 pt-2 text-neutral-500">
                            {m.linkedinUrl && (
                              <a href={m.linkedinUrl} target="_blank" rel="noopener noreferrer">
                                <Linkedin className="w-3.5 h-3.5 hover:text-white transition-colors" />
                              </a>
                            )}
                            {m.githubUrl && (
                              <a href={m.githubUrl} target="_blank" rel="noopener noreferrer">
                                <Github className="w-3.5 h-3.5 hover:text-white transition-colors" />
                              </a>
                            )}
                            <div className="flex-grow" />
                            
                            <div className="flex gap-1.5 shrink-0">
                              <button 
                                onClick={() => startEditTeam(m)}
                                className="p-1 px-2 text-[10px] uppercase font-black bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-400 hover:text-white rounded-md transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <Edit className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button 
                                onClick={() => handleDeleteTeam(m.id, m.role)}
                                className="p-1 px-2 text-[10px] uppercase font-black bg-red-950/10 border border-red-900/20 hover:border-red-500/30 text-red-500 hover:text-red-400 rounded-md transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Drop</span>
                              </button>
                            </div>
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* TAB C: SHEETS REGISTRATION MAPPING (HIGH-FIDELITY SUMMARY) */}
          {/* ========================================================= */}
          {activeTab === "sheet-tracker" && (userRole === "super_admin" || userRole === "admin") && (
            <div className="bg-neutral-950 border border-neutral-900 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl animate-fade-in max-w-4xl">
              <div className="space-y-1">
                <h2 className="text-xl font-extrabold uppercase font-display text-white">
                  Event Spreadsheet Configuration Mapping
                </h2>
                <p className="text-xs text-neutral-500">
                  This summary lists every event scheduled in the database and shows whether it contains an assigned Google Sheet link. High-fidelity integrations will write user registrations to these sheets in real-time.
                </p>
              </div>

              <div className="space-y-4">
                {eventsList.map((ev) => {
                  const hasSheet = !!ev.googleSheetId;
                  return (
                    <div key={ev.id} className="border border-neutral-900 rounded-2xl p-4 bg-neutral-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 justify-between transition-all hover:border-neutral-800 group">
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold tracking-widest text-lime-primary font-label">
                          {ev.category || "EVENT"}
                        </span>
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display truncate max-w-[280px]">
                          {ev.title}
                        </h3>
                        <p className="text-xs text-neutral-500 font-mono font-bold">Event ID: {ev.id}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        {hasSheet ? (
                          <div className="flex flex-col sm:items-end">
                            <span className="text-[9px] uppercase font-black text-emerald-400 flex items-center gap-1 font-label">
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>Active Link Active</span>
                            </span>
                            <span className="text-[10px] text-neutral-500 font-mono truncate max-w-[200px] mt-0.5">
                              {ev.googleSheetId}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[9px] uppercase font-black text-amber-500 flex items-center gap-1 font-label">
                            <Link className="w-3.5 h-3.5" />
                            <span>No URL Bound</span>
                          </span>
                        )}
                        <button 
                          onClick={() => {
                            setActiveTab("events");
                            startEditEvent(ev);
                          }}
                          className="bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Modify URL
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB D: PERMISSIONS PANEL (ROLE-BASED ACCESS CONTROL) */}
          {/* ========================================================= */}
          {activeTab === "permissions" && (userRole === "super_admin" || userRole === "admin") && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              
              {/* Left Column: Rules & Assignment Form */}
              <div className="lg:col-span-5 space-y-6">
                
                {/* Security Policy Information Card */}
                <div className="bg-neutral-950 border border-neutral-900 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-2 text-lime-primary text-xs font-black uppercase font-label">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Security & Access Guidelines</span>
                  </div>
                  <div className="space-y-3 text-xs text-neutral-400 leading-relaxed font-sans">
                    <p>
                      <strong className="text-white">Primary Super Admin:</strong> Has unlimited, absolute root clearance. Can approve or reject any roles requested by other admins.
                    </p>
                    <p>
                      <strong className="text-white">Admins (Co-Admins):</strong> Can schedule events, modify spreadsheets, and invite new staff. However, inviting new staff creates a <span className="text-amber-400 font-bold">Pending Request</span> which requires Primary Super Admin approval before activation.
                    </p>
                    <p>
                      <strong className="text-white">Managers (VPS):</strong> Restricted purely to roster induction for Tier 3 roles (Core Members, Design Leads, etc). Cannot modify Executive/Faculty roles, access spreadsheet linkages, or open this permissions control panel.
                    </p>
                  </div>
                </div>

                {/* Form to Assign Role */}
                <div className="bg-[#0b0b0b] border border-neutral-900 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl">
                  <div className="space-y-1">
                    <h2 className="text-lg font-extrabold uppercase font-display text-white">
                      Assign Staff Credentials
                    </h2>
                    <p className="text-xs text-neutral-500 font-sans">
                      {userRole === "super_admin" 
                        ? "Enter an email to immediately grant active access." 
                        : "Enter an email to request access approval from the Primary Super Admin."}
                    </p>
                  </div>

                  <form onSubmit={handleSaveRole} className="space-y-4">
                    {/* Email Input */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Google Account Email</label>
                      <input 
                        type="email"
                        required
                        placeholder="e.g. member@imsec.ac.in"
                        value={permEmail}
                        onChange={(e) => setPermEmail(e.target.value)}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                      />
                    </div>

                    {/* Role Choice */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black text-neutral-400 font-label">Access Level</label>
                      <select 
                        value={permRole}
                        onChange={(e) => setPermRole(e.target.value as any)}
                        className="w-full bg-[#111] border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-lime-primary transition-all font-sans"
                      >
                        <option value="manager">MANAGER (Roster induction only)</option>
                        <option value="admin">CO-ADMIN (Events, Sheets, Invitations)</option>
                      </select>
                    </div>

                    <button 
                      type="submit"
                      disabled={actionLoading}
                      className="w-full bg-lime-primary hover:bg-white text-black font-extrabold text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all font-label flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-lime-primary/10"
                    >
                      {actionLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>{userRole === "super_admin" ? "Directly Assign Role" : "Request Role Approval"}</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Right Column: Roles List & Pending Invites */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* Heading */}
                <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
                  <h2 className="text-sm font-extrabold uppercase font-label text-neutral-400">
                    Staff & Security Clearance Entries
                  </h2>
                  <span className="text-xs font-mono text-neutral-600 font-bold">
                    {rolesList.length + 1} Total Records
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Hardcoded Primary Super Admin display */}
                  <div className="border border-lime-primary/30 rounded-2xl p-4 bg-lime-primary/5 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-black text-white font-display">a2023cs9790@imsec.ac.in</h3>
                        <span className="bg-lime-primary/15 border border-lime-primary/30 text-lime-primary text-[8px] font-black uppercase px-2 py-0.5 rounded-full font-mono">
                          Primary Root
                        </span>
                      </div>
                      <p className="text-[10px] text-neutral-500 font-sans">
                        Founder and Primary Admin of Tech Triumphs
                      </p>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-lime-primary shrink-0" />
                  </div>

                  {/* Dynamic Roles List */}
                  {rolesList.map((entry) => {
                    const isPending = entry.status === "pending";
                    return (
                      <div 
                        key={entry.id} 
                        className={`border rounded-2xl p-4 bg-neutral-950 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-neutral-800 ${
                          isPending ? "border-amber-500/20 bg-amber-500/5" : "border-neutral-900"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-extrabold text-white font-display truncate max-w-[240px]">
                              {entry.email}
                            </h3>
                            <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full font-mono ${
                              entry.role === "admin" 
                                ? "bg-cyan-500/10 border border-cyan-500/20 text-cyan-400" 
                                : "bg-purple-500/10 border border-purple-500/20 text-purple-400"
                            }`}>
                              {entry.role}
                            </span>
                            {isPending && (
                              <span className="bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[8px] font-black uppercase px-2 py-0.5 rounded-full font-mono animate-pulse">
                                Pending OK
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-neutral-500 font-sans">
                            Assigned by: {entry.assignedBy || "Supervisor"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 self-end md:self-center">
                          {isPending && userRole === "super_admin" && (
                            <button 
                              onClick={() => handleApproveRole(entry.id)}
                              className="bg-emerald-950 border border-emerald-900 text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider cursor-pointer flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Give OK</span>
                            </button>
                          )}
                          
                          {userRole === "super_admin" ? (
                            <button 
                              onClick={() => handleRejectRole(entry.id)}
                              className="bg-red-950/10 border border-red-900/20 hover:border-red-500/30 text-red-500 hover:text-red-400 px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider cursor-pointer flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isPending ? "Deny" : "Revoke"}</span>
                            </button>
                          ) : (
                            isPending && (
                              <span className="text-[10px] text-amber-500 font-semibold italic font-sans">
                                Awaiting Founder OK
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {rolesList.length === 0 && (
                    <div className="text-center p-8 bg-[#0a0a0a] border border-neutral-900 rounded-2xl text-neutral-500 font-mono text-xs">
                      No additional staff access configurations added yet.
                    </div>
                  )}
                </div>

              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
}
