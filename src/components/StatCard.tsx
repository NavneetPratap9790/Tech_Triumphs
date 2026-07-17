import React from "react";
import * as Icons from "lucide-react";
import { HeroStat } from "../data/clubData";

interface StatCardProps {
  stat: HeroStat;
  key?: string;
}

export function StatCard({ stat }: StatCardProps) {
  // Dynamically resolve lucide icon safely
  const LucideIcon = (Icons as any)[stat.icon] || Icons.HelpCircle;

  return (
    <div 
      className="bg-white p-8 rounded-3xl shadow-[0_10px_30px_rgba(0,0,0,0.02)] border border-transparent flex flex-col items-center text-center group transition-all duration-300"
      id={`stat-card-${stat.id}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-neutral-50 flex items-center justify-center mb-4 group-hover:bg-lime-primary text-club-dark transition-colors duration-300">
        <LucideIcon className="w-7 h-7 text-club-dark" />
      </div>
      <div className="text-3xl font-extrabold text-club-dark mb-1 font-display tracking-tight">
        {stat.value}
      </div>
      <div className="text-sm font-bold text-club-text uppercase tracking-tight font-label">
        {stat.label}
      </div>
    </div>
  );
}
