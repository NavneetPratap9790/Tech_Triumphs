/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./components/HomePage";
import { TeamPage } from "./components/TeamPage";
import { EventsPage } from "./components/EventsPage";
import { RegisterPage } from "./components/RegisterPage";
import { AdminPage } from "./components/AdminPage";
import { InteractiveGridBackground } from "./components/InteractiveGridBackground";
import { User as FirebaseUser } from "firebase/auth";
import { LogIn } from "lucide-react";
import { initAuth, googleSignIn, logout as firebaseLogout } from "./firebase";

export default function App() {
  const [currentView, setCurrentView] = useState<string>("home");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventsTab, setEventsTab] = useState<"upcoming" | "archive">("upcoming");
  
  // Auth State Machine
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Verification gating
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingEventId, setPendingEventId] = useState<string | null>(null);

  // Initialize Auth Sync Observer
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser) => {
        setUser(currentUser);
        setAuthLoading(false);
      },
      () => {
        setUser(null);
        setAuthLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await googleSignIn();
    } catch (err) {
      console.error("Interactive sign-in aborted or failed:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await firebaseLogout();
    } catch (err) {
      console.error("Sign-out failed:", err);
    }
  };

  // Sync hash status for shareable links & dynamic back/forward support
  useEffect(() => {
    function parseHash() {
      const hash = window.location.hash || "#/";
      
      if (hash.startsWith("#/team") || hash.startsWith("#/members")) {
        setCurrentView("members");
        window.scrollTo(0, 0);
      } else if (hash.startsWith("#/admin")) {
        setCurrentView("admin");
        window.scrollTo(0, 0);
      } else if (hash.startsWith("#/events/register")) {
        setCurrentView("register");
        // Extract selected event parameter if present: e.g. #/events/register?event=event-ai-hackathon
        const queryIdx = hash.indexOf("?");
        if (queryIdx !== -1) {
          const params = new URLSearchParams(hash.substring(queryIdx));
          const eventId = params.get("event");
          if (eventId) {
            setSelectedEventId(eventId);
          }
        }
        window.scrollTo(0, 0);
      } else if (hash.startsWith("#/events")) {
        setCurrentView("events");
        if (hash.includes("archive")) {
          setEventsTab("archive");
        } else {
          setEventsTab("upcoming");
          window.scrollTo(0, 0);
        }
      } else {
        // Fallback or home view
        setCurrentView("home");
        if (hash.includes("about-pillars")) {
          setTimeout(() => {
            const el = document.getElementById("pillars-section");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }, 150);
        } else {
          window.scrollTo(0, 0);
        }
      }
    }

    parseHash(); // Execute initially
    window.addEventListener("hashchange", parseHash);
    return () => window.removeEventListener("hashchange", parseHash);
  }, []);

  // Handler for custom local links or buttons
  const navigateTo = (view: string, extra?: string) => {
    if (view === "home") {
      if (extra === "about-pillars") {
        window.location.hash = "#/home/about-pillars";
      } else {
        window.location.hash = "#/";
      }
    } else if (view === "members") {
      window.location.hash = "#/team";
    } else if (view === "events") {
      if (extra === "archive") {
        window.location.hash = "#/events/archive";
      } else {
        window.location.hash = "#/events/upcoming";
      }
    } else if (view === "register") {
      if (extra) {
        window.location.hash = `#/events/register?event=${extra}`;
      } else {
        window.location.hash = "#/events/register";
      }
    } else if (view === "admin") {
      window.location.hash = "#/admin";
    }
  };

  const handleRegisterFromCard = (eventId: string) => {
    if (!user) {
      setPendingEventId(eventId);
      setShowAuthModal(true);
    } else {
      setSelectedEventId(eventId);
      navigateTo("register", eventId);
    }
  };

  const handleModalSignIn = async () => {
    try {
      const u = await googleSignIn();
      if (u) {
        setShowAuthModal(false);
        const targetEventId = pendingEventId || "";
        setSelectedEventId(targetEventId);
        navigateTo("register", targetEventId);
        setPendingEventId(null);
      }
    } catch (err) {
      console.error("Google modal sign-in failed:", err);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#0A0A0A] text-white relative animate-fade-in">
      {/* Dynamic Background System */}
      <InteractiveGridBackground />

      {/* Google Sign-In Integration Modal Backdrop */}
      {showAuthModal && (
        <div 
          className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
          id="auth-handshake-modal"
        >
          <div className="bg-neutral-950 border border-neutral-800 rounded-3xl p-8 max-w-md w-full shadow-2xl relative text-center leading-normal animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-lime-primary/10 border border-lime-primary/20 flex items-center justify-center mx-auto mb-6">
              <LogIn className="w-8 h-8 text-lime-primary animate-pulse" />
            </div>

            <h2 className="text-2xl font-black uppercase tracking-tight font-display text-white">
              Identity Verification
            </h2>

            <p className="text-xs text-neutral-400 font-sans mt-3 line-height-relaxed">
              To proceed with registration, please perform a secure Google authentication. Your verified full name and official email and coordinates will be protected and mapped directly inside the student manifest.
            </p>

            <div className="space-y-3 mt-8">
              <button
                onClick={handleModalSignIn}
                className="w-full bg-lime-primary hover:bg-[#DFFF00] text-black font-extrabold text-xs uppercase tracking-widest py-4 rounded-xl transition-all cursor-pointer shadow-lg shadow-lime-primary/20 flex items-center justify-center gap-2"
              >
                <span>Continue with Google</span>
              </button>
              
              <button
                onClick={() => {
                  setShowAuthModal(false);
                  setPendingEventId(null);
                }}
                className="w-full bg-transparent border border-neutral-800 hover:border-neutral-700 text-neutral-400 hover:text-white font-bold text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all cursor-pointer"
              >
                Cancel Process
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Navigation Header toolbar */}
      <Header 
        currentView={currentView} 
        onNavigate={navigateTo} 
        user={user} 
        onLogin={handleLogin} 
        onLogout={handleLogout} 
      />

      {/* Dynamic Main View Switch Routing */}
      <main className="flex-grow">
        {currentView === "home" && (
          <HomePage onNavigate={navigateTo} />
        )}
        
        {currentView === "members" && (
          <TeamPage onNavigate={navigateTo} />
        )}
        
        {currentView === "events" && (
          <EventsPage 
            initialTab={eventsTab} 
            onRegister={handleRegisterFromCard} 
            onNavigate={navigateTo} 
          />
        )}
        
        {currentView === "register" && (
          <RegisterPage 
            selectedEventId={selectedEventId} 
            onNavigate={navigateTo} 
            user={user}
            onLogin={handleLogin}
          />
        )}

        {currentView === "admin" && (
          <AdminPage 
            onNavigate={navigateTo} 
            user={user}
            onLogin={handleLogin}
          />
        )}
      </main>

      {/* Global Tonal Footer component */}
      <Footer onNavigate={navigateTo} />
    </div>
  );
}

