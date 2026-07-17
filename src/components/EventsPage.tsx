import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Trophy, ChevronRight, HelpCircle, ArrowUpRight, ArrowRight, Layers, Users, Loader2 } from "lucide-react";
import { UpcomingEvent, PastEvent } from "../data/clubData";
import { EventCard } from "./EventCard";
import { PastEventCard } from "./PastEventCard";
import { fetchEvents } from "../services/dbService";

interface EventsPageProps {
  initialTab?: "upcoming" | "archive";
  onRegister: (eventId: string) => void;
  onNavigate: (view: string, extra?: string) => void;
}

export function EventsPage({ initialTab = "upcoming", onRegister, onNavigate }: EventsPageProps) {
  const [activeTab, setActiveTab] = useState<"upcoming" | "archive">(initialTab);
  const [activeFilter, setActiveFilter] = useState<string>("All Events");
  
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
  const [pastEvents, setPastEvents] = useState<PastEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  const archiveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadEvents() {
      try {
        const { upcoming, archive } = await fetchEvents();
        setUpcomingEvents(upcoming);
        setPastEvents(archive);
      } catch (err) {
        console.error("Error loading events:", err);
      } finally {
        setLoading(false);
      }
    }
    loadEvents();
  }, []);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      if (initialTab === "archive") {
        setTimeout(() => {
          archiveRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 300);
      }
    }
  }, [initialTab]);

  // Handler for dynamic filters of upcoming events database
  const filteredUpcoming = upcomingEvents.filter((e) => {
    if (activeFilter === "All Events") return true;
    if (activeFilter === "Workshops") return e.category === "WORKSHOP" || e.category === "DESIGN";
    if (activeFilter === "Competitions") return e.category === "COMPETITION";
    if (activeFilter === "Hackathons") return e.category === "HACKATHON";
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 text-lime-primary animate-spin mx-auto" />
          <p className="text-xs text-neutral-400 font-mono tracking-wider font-bold">LOADING TECH CLUB EVENTS...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-12 py-12 min-h-screen">
      
      {/* Tab Select Controller */}
      <div className="flex items-center justify-center gap-4 mb-16 bg-neutral-900/60 p-1.5 rounded-full border border-neutral-800 max-w-sm mx-auto">
        <button 
          onClick={() => {
            setActiveTab("upcoming");
            onNavigate("events", "upcoming");
          }}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider rounded-full transition-all cursor-pointer font-label ${
            activeTab === "upcoming" 
              ? "bg-lime-primary text-club-dark font-black" 
              : "text-neutral-400 hover:text-white"
          }`}
        >
          Upcoming Events
        </button>
        <button 
          onClick={() => {
            setActiveTab("archive");
            onNavigate("events", "archive");
          }}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider rounded-full transition-all cursor-pointer font-label ${
            activeTab === "archive" 
              ? "bg-lime-primary text-club-dark font-black" 
              : "text-neutral-400 hover:text-white"
          }`}
        >
          Past Archive
        </button>
      </div>

      {activeTab === "upcoming" ? (
        /* ==================== UPCOMING EVENTS SECTION ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start animate-fade-in">
          
          {/* Left Sticky Headline & Category Selection */}
          <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-8">
            <div>
              <span className="text-xs font-bold tracking-widest uppercase mb-4 block text-lime-primary font-label">
                Upcoming Schedule
              </span>
              <h1 className="text-5xl font-black leading-tight text-white font-display uppercase tracking-tight">
                Explore. Learn.<br />
                Compete. <span className="bg-lime-primary text-club-dark px-3 inline-block shadow-sm">Win.</span>
              </h1>
              <p className="mt-6 text-neutral-400 text-base leading-relaxed max-w-xs font-sans">
                Join our upcoming events to test your stamina, collaborate on team products, and earn prizes.
              </p>
            </div>

            {/* Category Filter Pills (Functional state modifier) */}
            <div className="flex flex-col gap-2.5 max-w-xs" id="dynamic-category-chips">
              {["All Events", "Workshops", "Competitions", "Hackathons"].map((filter) => (
                <button 
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  className={`w-full text-left px-5 py-3 rounded-xl text-sm font-bold tracking-wide transition-all cursor-pointer font-label text-left ${
                    activeFilter === filter 
                      ? "bg-lime-primary text-club-dark font-extrabold shadow-sm scale-[1.01]" 
                      : "bg-[#111] hover:bg-[#161616] text-neutral-300 border border-neutral-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{filter}</span>
                    {activeFilter === filter && <ChevronRight className="w-4 h-4 text-club-dark" />}
                  </div>
                </button>
              ))}
            </div>
          </aside>

          {/* Right Events Grid Rendering */}
          <section className="lg:col-span-8 space-y-5">
            {upcomingEvents.length === 0 ? (
              <div className="bg-[#111111] p-12 rounded-2xl border border-neutral-800 text-center text-neutral-500">
                <HelpCircle className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <p className="font-semibold text-lg text-white">No events scheduled yet</p>
                <p className="text-xs text-neutral-500 mt-1">Check back later or follow our social accounts for active schedule announcements.</p>
              </div>
            ) : filteredUpcoming.length > 0 ? (
              filteredUpcoming.map((event) => (
                <EventCard 
                  key={event.id} 
                  event={event} 
                  onRegister={onRegister} 
                />
              ))
            ) : (
              <div className="bg-[#111111] p-12 rounded-2xl border border-neutral-800 text-center text-neutral-500">
                <HelpCircle className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <p className="font-semibold text-lg">No events found matching your filter category.</p>
                <button 
                  onClick={() => setActiveFilter("All Events")} 
                  className="text-lime-primary hover:underline text-sm font-semibold mt-2 cursor-pointer"
                >
                  Show all events
                </button>
              </div>
            )}
          </section>

        </div>
      ) : (
        /* ==================== PAST EVENTS (ARCHIVE) TIMELINE ==================== */
        <div ref={archiveRef} className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start animate-fade-in">
          
          {/* Left sticky introduction header */}
          <div className="lg:col-span-4 lg:sticky lg:top-32 flex flex-col">
            <p className="font-bold text-xs text-lime-primary uppercase mb-3 tracking-widest font-label">
              Archive directory
            </p>
            <h1 className="text-5xl font-black text-white leading-none font-display uppercase tracking-tight mb-6">
              Our Journey <br />
              <span className="text-lime-primary bg-neutral-900 border border-neutral-800 px-4 py-1.5 rounded-xl text-3xl md:text-4xl shadow-lg mt-3 inline-block uppercase select-none font-sans italic tracking-wide">
                So Far.
              </span>
            </h1>
            <p className="font-sans text-neutral-400 text-sm leading-relaxed max-w-sm mb-8">
              From high-stakes hackathons to intensive technical bootcamps, we create immersive experiences that foster lifelong connections and empower student developers.
            </p>
            
            <button 
              onClick={() => {
                setActiveTab("upcoming");
                onNavigate("events", "upcoming");
              }}
              className="group inline-flex items-center gap-2 border-2 border-neutral-700 hover:border-lime-primary hover:text-lime-primary text-white font-bold py-3.5 px-6 rounded-xl transition-all font-label text-sm self-start cursor-pointer"
            >
              <span>Explore Upcoming Events</span>
              <ArrowRight className="w-4 h-4 cursor-pointer" />
            </button>
          </div>

          {/* Right vertical timeline elements */}
          <div className="lg:col-span-8 flex gap-8">
            {pastEvents.length > 0 ? (
              <>
                {/* Timeline connectors in column */}
                <div className="hidden md:flex flex-col items-center relative shrink-0">
                  <div className="w-0.5 h-full bg-neutral-800 absolute" />
                  <div className="flex flex-col gap-60 pt-8">
                    <div className="w-4.5 h-4.5 bg-lime-primary border-4 border-[#0A0A0A] rounded-full relative z-10 shadow-[0_0_10px_#DFFF00]" />
                    <div className="w-4.5 h-4.5 bg-lime-primary border-4 border-[#0A0A0A] rounded-full relative z-10 shadow-[0_0_10px_#DFFF00]" />
                    <div className="w-4.5 h-4.5 bg-lime-primary border-4 border-[#0A0A0A] rounded-full relative z-10 shadow-[0_0_10px_#DFFF00]" />
                  </div>
                </div>

                {/* Past Events timeline cards */}
                <div className="flex flex-col gap-8 w-full">
                  {pastEvents.map((pastEv) => (
                    <PastEventCard key={pastEv.id} event={pastEv} />
                  ))}
                </div>
              </>
            ) : (
              <div className="bg-[#111111] p-12 rounded-2xl border border-neutral-800 text-center text-neutral-500 w-full">
                <HelpCircle className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                <p className="font-semibold text-lg text-white">No past events recorded yet</p>
                <p className="text-xs text-neutral-500 mt-1">Our dynamic historical timeline will build automatically as events conclude.</p>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ==================== COLLABORATIVE SPONSOR CTA ==================== */}
      <footer className="mt-28 py-2 relative z-30">
        <div className="bg-lime-primary text-club-dark rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="flex items-center gap-6">
            <div className="hidden sm:block p-4.5 bg-club-dark rounded-2xl text-lime-primary">
              <Users className="w-10 h-10 text-lime-primary" />
            </div>
            <div>
              <h4 className="text-xl md:text-2xl font-extrabold font-display">Want to collaborate or sponsor are event?</h4>
              <p className="font-semibold text-club-dark/80 text-sm font-sans mt-1">Let's build the future together.</p>
            </div>
          </div>
          <button 
            onClick={() => onNavigate("home", "about-pillars")}
            className="bg-club-dark text-white hover:bg-neutral-900 hover:scale-105 active:scale-95 transition-all px-8 py-3.5 rounded-xl font-bold flex items-center gap-2.5 cursor-pointer shadow-lg tracking-wide text-sm font-label"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4 cursor-pointer" />
          </button>
        </div>
      </footer>

    </div>
  );
}
