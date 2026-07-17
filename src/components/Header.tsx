import React, { useState, useEffect, useRef } from "react";
import { Terminal, ChevronDown, Sparkles, ArrowRight, Menu, X, Home, Clipboard, Bell, User, LogIn, LogOut, ShieldCheck } from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";
import links from "../data/links.json";

interface HeaderProps {
  currentView: string;
  onNavigate: (view: string, extra?: string) => void;
  user: FirebaseUser | null;
  onLogin: () => void;
  onLogout: () => void;
}

export function Header({ currentView, onNavigate, user, onLogin, onLogout }: HeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  // Profile dropdown state
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Mobile menu state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isAdmin = user?.email === "a2023cs9790@imsec.ac.in";

  // Premium menu links with custom outline icons styled to replicate the uploaded mockup pattern
  const mobileLinks = [
    { id: "home", label: "Home", icon: Home, action: () => onNavigate("home") },
    { 
      id: "about",
      label: "About", 
      icon: Clipboard, 
      action: () => {
        onNavigate("home", "about-pillars");
        setTimeout(() => {
          const el = document.getElementById("pillars-section");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 150);
      } 
    },
    { id: "events", label: "Events", icon: Bell, action: () => onNavigate("events") },
    { id: "members", label: "Members", icon: User, action: () => onNavigate("members") },
    { id: "admin", label: "Admin", icon: ShieldCheck, action: () => onNavigate("admin") }
  ];

  return (
    <header className="w-full sticky top-0 z-50 bg-[#0A0A0A]/95 backdrop-blur-md border-b border-neutral-800">
      <nav className="flex justify-between items-center h-20 px-6 md:px-12 w-full max-w-7xl mx-auto">
        
        {/* Brand Logo */}
        <button 
          onClick={() => onNavigate("home")} 
          className="flex items-center gap-2 group text-left cursor-pointer"
        >
          <div className="font-extrabold text-xl tracking-tight text-white font-sans transition-colors group-hover:text-lime-primary">
            Tech <span className="text-white">Triumphs</span>
          </div>
        </button>

        {/* Dynamic Nav Links - Hidden on screens below LG desktop cutoff */}
        <div className="hidden lg:flex items-center space-x-10 font-bold text-sm text-neutral-400 font-label">
          {/* Home Link */}
          <button 
            onClick={() => onNavigate("home")}
            className={`cursor-pointer hover:text-white transition-colors duration-200 pb-1 ${
              currentView === "home" ? "text-lime-primary border-b-2 border-lime-primary" : ""
            }`}
          >
            Home
          </button>

          {/* Events Link */}
          <button 
            onClick={() => onNavigate("events")}
            className={`cursor-pointer hover:text-white transition-colors duration-200 pb-1 ${
              currentView === "events" ? "text-lime-primary border-b-2 border-lime-primary" : ""
            }`}
          >
            Events
          </button>

          {/* Members Link */}
          <button 
            onClick={() => onNavigate("members")}
            className={`cursor-pointer hover:text-white transition-colors duration-205 pb-1 ${
              currentView === "members" ? "text-lime-primary border-b-2 border-lime-primary" : ""
            }`}
          >
            Members
          </button>

          {/* About Programmatic Smooth Scroll */}
          <button 
            onClick={() => {
              onNavigate("home", "about-pillars");
              const el = document.getElementById("pillars-section");
              if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            className="cursor-pointer hover:text-white transition-colors duration-200 pb-1 text-neutral-400"
          >
            About
          </button>

          {/* Admin Link */}
          <button
            onClick={() => onNavigate("admin")}
            className={`flex items-center gap-1.5 cursor-pointer text-neutral-400 hover:text-white transition-colors duration-200 pb-1 ${
              currentView === "admin" ? "text-lime-primary border-b-2 border-lime-primary font-black animate-pulse" : ""
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-lime-primary" />
            <span>Admin</span>
          </button>
        </div>

        {/* Action CTA Button & Auth System */}
        <div className="hidden lg:flex items-center gap-4">
          <a 
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex bg-[#25D366] text-black hover:bg-white hover:scale-[1.03] active:scale-[0.98] px-5 py-2 rounded-lg font-extrabold text-xs tracking-wide font-label transition-all duration-200 cursor-pointer shadow-md shadow-emerald-500/10 items-center justify-center h-10 gap-1.5"
          >
            <span>Join WhatsApp</span>
          </a>

          {user ? (
            /* Logged In Google profile container */
            <div className="relative font-sans" ref={profileDropdownRef}>
              <button 
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 rounded-full py-1.5 pl-1.5 pr-3 text-left transition-all cursor-pointer h-10 max-w-[200px]"
              >
                <img 
                  src={user.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150"} 
                  alt={user.displayName || "User"} 
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-neutral-700 shrink-0"
                />
                <span className="text-neutral-300 font-bold text-xs truncate max-w-[90px]">
                  {user.displayName?.split(" ")[0] || "Profile"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 top-11 mt-1 w-56 bg-[#111111] border border-neutral-800 rounded-xl py-2 shadow-2xl animate-fade-in text-neutral-300 z-50">
                  <div className="px-4 py-2 border-b border-neutral-900 leading-normal">
                    <p className="text-xs font-black text-white truncate">{user.displayName}</p>
                    <p className="text-[10px] text-neutral-500 truncate mt-0.5">{user.email}</p>
                  </div>
                  {isAdmin && (
                    <button 
                      onClick={() => {
                        onNavigate("admin");
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 text-xs hover:bg-neutral-900 text-lime-primary flex items-center gap-2 transition-colors font-semibold"
                    >
                      <ShieldCheck className="w-4 h-4 text-lime-primary" />
                      <span>Admin Panel</span>
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      onLogout();
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs hover:bg-neutral-900 text-red-400 flex items-center gap-2 transition-colors font-semibold"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Login with Google CTA buttons */
            <button 
              onClick={onLogin}
              className="flex bg-lime-primary text-black hover:bg-white hover:scale-[1.03] active:scale-[0.98] px-5 py-2 rounded-lg font-extrabold text-xs tracking-wide font-label transition-all duration-200 cursor-pointer shadow-md shadow-lime-primary/10 items-center justify-center h-10 gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>

        {/* Toggle Menu Trigger - Animated X or Hamburger icon */}
        <div className="flex items-center gap-3 lg:hidden">
          {user && (
            <img 
              src={user.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150"} 
              alt={user.displayName || "User"} 
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full border border-neutral-800"
            />
          )}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="text-zinc-400 hover:text-white p-2 transition-colors cursor-pointer"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6 animate-fade-in" />
            ) : (
              <Menu className="w-6 h-6 animate-fade-in" />
            )}
          </button>
        </div>
        
      </nav>

      {/* Smooth top dropdown animation section for navigation links and Join Us button */}
      <div 
        className={`absolute top-20 left-0 right-0 w-full bg-black border-b border-zinc-900 transition-all duration-300 ease-in-out z-40 select-none overflow-hidden ${
          isMobileMenuOpen 
            ? "max-h-[500px] opacity-100 visible border-t border-zinc-900/50 shadow-2xl" 
            : "max-h-0 opacity-0 invisible"
        }`}
      >
        <div className="px-6 py-6 flex flex-col gap-6 max-w-7xl mx-auto">
          {/* Symmetrical Left-Aligned Navigation item panel */}
          <div className="flex flex-col gap-1">
            {mobileLinks.map((link, idx) => {
              return (
                <button
                  key={idx}
                  onClick={() => {
                    link.action();
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-zinc-900/50 transition-all duration-150 group"
                >
                  <span className="text-lg font-black tracking-wider text-white group-hover:text-lime-primary transition-colors duration-150 font-display uppercase block">
                    {link.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Premium high-contrast Join Us option and copyright brand block */}
          <div className="pt-4 border-t border-zinc-900 flex flex-col gap-4">
            {user ? (
              <button
                onClick={() => {
                  onLogout();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full bg-red-600/20 border border-red-500/30 text-red-200 active:scale-95 py-3.5 rounded-xl font-bold uppercase tracking-wider text-xs transition-all duration-200 shadow-md cursor-pointer text-center block"
              >
                Sign Out ({user.displayName?.split(" ")[0]})
              </button>
            ) : (
              <button 
                onClick={() => {
                  onLogin();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full bg-lime-primary text-black hover:bg-white active:scale-95 py-3.5 rounded-xl font-extrabold uppercase tracking-wider text-xs transition-all duration-200 shadow-md cursor-pointer text-center block"
              >
                Sign In with Google
              </button>
            )}
            
            <a 
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-white hover:text-black py-3.5 rounded-xl font-extrabold uppercase tracking-wider text-xs transition-all duration-150 cursor-pointer text-center block"
            >
              Join WhatsApp
            </a>
            <p className="text-[9px] uppercase tracking-[0.2em] text-zinc-600 font-mono text-center font-bold select-none">
              Tech Triumphs • 2026
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

