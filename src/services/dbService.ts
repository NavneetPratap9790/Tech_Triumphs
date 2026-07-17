import { 
  collection, 
  getDocs, 
  getDoc,
  setDoc, 
  doc, 
  deleteDoc, 
  Timestamp, 
  query, 
  orderBy,
  serverTimestamp
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { UpcomingEvent, PastEvent, TeamMember, UPCOMING_EVENTS, PAST_EVENTS, TEAM_MEMBERS } from "../data/clubData";

// Normalized roles mapping
export const ROLE_MAP_TO_DB: Record<string, string> = {
  "FACULTY": "Faculty",
  "PRESIDENT": "President",
  "VICE PRESIDENT": "Vice President",
  "CORE MEMBER": "Core Member",
  "Faculty": "Faculty",
  "President": "President",
  "Vice President": "Vice President",
  "Core Member": "Core Member"
};

export const ROLE_MAP_FROM_DB: Record<string, string> = {
  "Faculty": "FACULTY",
  "President": "PRESIDENT",
  "Vice President": "VICE PRESIDENT",
  "Core Member": "CORE MEMBER"
};

/**
 * Uploads an image file to Firebase Storage and returns the download URL.
 */
export async function uploadImage(path: string, file: File): Promise<string> {
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}

/**
 * Fetches all events from Firestore.
 * If the collection is empty, automatically seeds with standard default club data.
 */
export async function fetchEvents(): Promise<{ upcoming: UpcomingEvent[]; archive: PastEvent[]; all: any[] }> {
  try {
    const eventsRef = collection(db, "events");
    const q = query(eventsRef, orderBy("date", "asc"));
    
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Timeout (3s) waiting for Firestore connection")), 3000)
    );

    const snapshot = await Promise.race([
      getDocs(q),
      timeoutPromise
    ]);
    
    let eventsList: any[] = [];
    snapshot.forEach((docSnap) => {
      eventsList.push({ uid: docSnap.id, ...docSnap.data() });
    });

    // Seed empty database automatically to guarantee beautiful rendering
    if (eventsList.length === 0) {
      console.log("Seeding events into Firestore...");
      
      // Let's seed the static upcoming events
      for (const ev of UPCOMING_EVENTS) {
        // Parse date formatted into a real Date
        // e.g. "20 June, 2025" or structured relative
        const dateObj = new Date(`${ev.month} ${ev.day}, ${ev.year} ${ev.timeFormatted}`);
        const finalDate = isNaN(dateObj.getTime()) ? new Date() : dateObj;
        
        const payload = {
          id: ev.id,
          title: ev.title,
          description: ev.description,
          date: Timestamp.fromDate(finalDate),
          venue: ev.venue,
          imageUrl: ev.category === "HACKATHON" 
            ? "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&q=80&w=600"
            : "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&q=80&w=600",
          status: "upcoming",
          googleSheetId: "",
          createdAt: Timestamp.now()
        };
        await setDoc(doc(db, "events", ev.id), payload);
        eventsList.push(payload);
      }

      // Let's seed static past events
      for (const ev of PAST_EVENTS) {
        const dateObj = new Date(ev.date);
        const finalDate = isNaN(dateObj.getTime()) ? new Date() : dateObj;
        
        const payload = {
          id: ev.id,
          title: ev.title,
          description: ev.description,
          date: Timestamp.fromDate(finalDate),
          venue: "Campus Audis and Labs",
          imageUrl: ev.image || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&q=80&w=600",
          status: "archived",
          googleSheetId: "",
          createdAt: Timestamp.now()
        };
        await setDoc(doc(db, "events", ev.id), payload);
        eventsList.push(payload);
      }
    }

    return compileEvents(eventsList);
  } catch (error: any) {
    if (error instanceof Error && error.message.includes("Timeout (3s)")) {
      console.warn("Error fetching events: Timeout (3s) waiting for Firestore connection. Utilizing offline mode gracefully.");
    } else {
      console.error("Error fetching events:", error);
    }
    // Fallback to static data if anything goes wrong
    return {
      upcoming: UPCOMING_EVENTS,
      archive: PAST_EVENTS,
      all: []
    };
  }
}

/**
 * Dynamic event compiler classifying status based on date/time.
 */
function compileEvents(eventsList: any[]) {
  const upcoming: UpcomingEvent[] = [];
  const archive: PastEvent[] = [];
  const now = new Date();

  eventsList.forEach((ev) => {
    // Treat timestamp cleanly
    const dObj = ev.date && typeof ev.date.toDate === 'function' ? ev.date.toDate() : new Date();
    
    const day = String(dObj.getDate()).padStart(2, "0");
    const month = dObj.toLocaleString("en-US", { month: "short" });
    const year = String(dObj.getFullYear());

    const dateFormatted = `${day} ${dObj.toLocaleString("en-US", { month: "long" })}, ${year}`;
    const timeFormatted = dObj.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

    // Enforce dynamic status transition (Past is shifted automatically to Archive)
    const passed = dObj.getTime() < now.getTime();
    const computedStatus = passed ? "archived" : ev.status;

    if (computedStatus === "upcoming") {
      upcoming.push({
        id: ev.id,
        month,
        day,
        year,
        title: ev.title,
        description: ev.description,
        tags: ev.category ? [ev.category] : ["Dynamic", "Interactive"],
        category: ev.category || "HACKATHON",
        dateFormatted,
        timeFormatted,
        venue: ev.venue || "Campus",
        googleSheetId: ev.googleSheetId,
        googleSheetUrl: ev.googleSheetUrl
      });
    } else {
      archive.push({
        id: ev.id,
        date: ev.dateString || dateFormatted.toUpperCase(),
        title: ev.title,
        description: ev.description,
        icon: ev.icon || "Trophy",
        image: ev.imageUrl || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&q=80&w=600",
        categoryBadge: ev.category || "TECH STUDY"
      });
    }
  });

  // Sort upcoming events: nearest date/time first
  upcoming.sort((a, b) => {
    const d1 = new Date(`${a.month} ${a.day}, ${a.year} ${a.timeFormatted}`).getTime();
    const d2 = new Date(`${b.month} ${b.day}, ${b.year} ${b.timeFormatted}`).getTime();
    return d1 - d2;
  });

  // Sort past events: most recent past first
  archive.sort((a, b) => {
    const d1 = new Date(a.date).getTime();
    const d2 = new Date(b.date).getTime();
    return d2 - d1;
  });

  return { upcoming, archive, all: eventsList };
}

/**
 * Fetches all team members. Seeding automatically is a mark of pristine quality.
 */
export async function fetchTeam(): Promise<TeamMember[]> {
  try {
    const teamRef = collection(db, "team");
    
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Timeout (3s) waiting for Firestore connection")), 3000)
    );

    const snapshot = await Promise.race([
      getDocs(teamRef),
      timeoutPromise
    ]);
    
    let membersList: any[] = [];
    snapshot.forEach((docSnap) => {
      membersList.push({ id: docSnap.id, ...docSnap.data() });
    });

    if (membersList.length === 0) {
      console.log("Seeding team into Firestore...");
      let index = 0;
      for (const m of TEAM_MEMBERS) {
        const payload = {
          id: m.id,
          name: m.name,
          role: ROLE_MAP_TO_DB[m.role] || "Core Member",
          imageUrl: m.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150",
          orderIndex: index++,
          subtitle: m.subtitle || m.role,
          department: m.department || "Engineering",
          linkedinUrl: m.linkedinUrl || "https://linkedin.com",
          githubUrl: m.githubUrl || "https://github.com",
          skills: m.skills || "Development • Logic • Coding"
        };
        await setDoc(doc(db, "team", m.id), payload);
        membersList.push(payload);
      }
    }

    // Sort by role rank first, then by orderIndex ascending
    const roleRank: Record<string, number> = {
      "Faculty": 1,
      "President": 2,
      "Vice President": 3,
      "Core Member": 4
    };

    return membersList.map((m) => ({
      id: m.id,
      name: m.name,
      role: ROLE_MAP_FROM_DB[m.role] || m.role, // convert to standard uppercase role labels of original code
      subtitle: m.subtitle,
      department: m.department,
      linkedinUrl: m.linkedinUrl,
      githubUrl: m.githubUrl,
      avatarUrl: m.imageUrl || m.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150",
      skills: m.skills
    })).sort((a, b) => {
      const displayRoleA = ROLE_MAP_TO_DB[a.role] || "Core Member";
      const displayRoleB = ROLE_MAP_TO_DB[b.role] || "Core Member";
      const rankA = roleRank[displayRoleA] || 99;
      const rankB = roleRank[displayRoleB] || 99;
      if (rankA !== rankB) return rankA - rankB;
      return (a as any).orderIndex - (b as any).orderIndex;
    });
  } catch (error: any) {
    if (error instanceof Error && error.message.includes("Timeout (3s)")) {
      console.warn("Error fetching team: Timeout (3s) waiting for Firestore connection. Utilizing offline mode gracefully.");
    } else {
      console.error("Error fetching team:", error);
    }
    return TEAM_MEMBERS;
  }
}
