import React from "react";
import { Instagram, Linkedin, MessageCircle, Heart, ArrowUpRight, Terminal } from "lucide-react";
import links from "../data/links.json";

interface FooterProps {
  onNavigate: (view: string, extra?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#111111] text-white pt-16 pb-8 border-t border-neutral-800" id="site-footer">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        
        {/* Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          
          {/* Column 1: Brand Info */}
          <div className="space-y-6">
            <button 
              onClick={() => onNavigate("home")} 
              className="flex items-center gap-2 group text-left cursor-pointer"
            >
              <div className="w-8 h-8 bg-neutral-900 border border-neutral-800 rounded-lg flex items-center justify-center text-lime-primary group-hover:scale-105 transition-transform">
                <Terminal className="w-5 h-5 text-lime-primary" />
              </div>
              <div className="font-extrabold text-2xl leading-none tracking-tighter uppercase">
                TECH<br />
                <span className="text-lime-primary">TRIUMPHS</span>
              </div>
            </button>
            <p className="text-gray-400 text-sm leading-relaxed max-w-sm">
              A student-driven tech community dedicated to learning, building and creating impact.
            </p>
            <p className="text-lime-primary font-extrabold text-sm uppercase tracking-wider">
              Learn. Build. Triumph.
            </p>
          </div>

          {/* Column 2: Navigation Links */}
          <div>
            <h4 className="font-bold text-xs tracking-widest uppercase mb-6 text-neutral-300">
              Navigation
            </h4>
            <ul className="space-y-3.5 text-sm text-gray-400 font-label">
              <li>
                <button 
                  onClick={() => onNavigate("home")} 
                  className="hover:text-lime-primary transition-colors cursor-pointer text-left"
                >
                  Home
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onNavigate("events")} 
                  className="hover:text-lime-primary transition-colors cursor-pointer text-left"
                >
                  Events
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onNavigate("members")} 
                  className="hover:text-lime-primary transition-colors cursor-pointer text-left"
                >
                  Members
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onNavigate("home", "about-pillars")} 
                  className="hover:text-lime-primary transition-colors cursor-pointer text-left"
                >
                  About
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Connect channels */}
          <div>
            <h4 className="font-bold text-xs tracking-widest uppercase mb-6 text-neutral-300">
              Connect
            </h4>
            <ul className="space-y-4 text-sm text-gray-400 font-label">
              <li>
                <a 
                  href="#" 
                  onClick={(e) => e.preventDefault()}
                  className="flex items-center gap-3 hover:text-lime-primary transition-colors cursor-not-allowed opacity-50"
                  title="Instagram coming soon"
                >
                  <Instagram className="w-5 h-5 text-neutral-500" />
                  <span>Instagram</span>
                </a>
              </li>
              <li>
                <a 
                  href={links.linkedin} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="flex items-center gap-3 hover:text-lime-primary transition-colors"
                >
                  <Linkedin className="w-5 h-5 text-neutral-500" />
                  <span>LinkedIn</span>
                </a>
              </li>
              <li>
                <a 
                  href={links.whatsapp} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="flex items-center gap-3 hover:text-lime-primary transition-colors"
                >
                  <MessageCircle className="w-5 h-5 text-neutral-500" />
                  <span>WhatsApp Group</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Stay in the Loop CTA */}
          <div className="space-y-6">
            <h4 className="font-bold text-xs tracking-widest uppercase text-neutral-300">
              Stay in the Loop
            </h4>
            <p className="text-gray-400 text-sm leading-relaxed">
              Join our WhatsApp community focused on high-quality technical updates and workshops.
            </p>
            <a 
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-between border border-lime-primary/50 hover:border-lime-primary px-5 py-3 rounded-xl text-white font-bold group hover:bg-lime-primary/10 transition-all w-full max-w-[260px]"
            >
              <span className="flex items-center gap-2.5 text-sm">
                <MessageCircle className="w-5 h-5 text-lime-primary" />
                <span>Join WhatsApp Group</span>
              </span>
              <ArrowUpRight className="w-4 h-4 ml-2 text-lime-primary" />
            </a>
          </div>

        </div>

        {/* Divider */}
        <hr className="border-neutral-800 mb-8" />

        {/* Footer Bottom Row */}
        <div className="flex flex-col md:flex-row justify-between items-center text-xs text-gray-500 gap-4">
          <p>© 2026 Tech Triumphs. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-2 text-center md:text-left justify-center md:justify-start">
            <span>Building the next generation of tech leaders.</span>
            <span className="hidden md:inline text-neutral-800 mx-1">|</span>
            <span className="flex items-center gap-1">
              Made with <Heart className="w-3.5 h-3.5 text-lime-primary fill-lime-primary mx-0.5" /> by Tech Triumphs
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
}
