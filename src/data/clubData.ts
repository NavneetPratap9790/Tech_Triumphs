export interface HeroStat {
  id: string;
  value: string;
  label: string;
  icon: string; // lucide icon name
}

export interface ClubPillar {
  id: string;
  number: string;
  title: string;
  description: string;
  theme: "lime" | "gray" | "dark" | "dark-gray";
}

export interface UpcomingEvent {
  id: string;
  month: string;
  day: string;
  year: string;
  title: string;
  description: string;
  tags: string[];
  category: "HACKATHON" | "WORKSHOP" | "COMPETITION" | "DESIGN" | string;
  dateFormatted: string;
  timeFormatted: string;
  venue: string;
  googleSheetId?: string;
  googleSheetUrl?: string;
}

export interface PastEvent {
  id: string;
  date: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  image: string; // unsplash or placeholder image URL
  categoryBadge: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  subtitle?: string;
  department: string;
  linkedinUrl: string;
  githubUrl: string;
  avatarUrl: string;
  skills?: string;
}

export const HERO_STATS: HeroStat[] = [
  {
    id: "stat-participants",
    value: "600+",
    label: "Event Participants",
    icon: "Users",
  },
  {
    id: "stat-events",
    value: "20+",
    label: "Events Organized",
    icon: "CalendarCheck",
  },
  {
    id: "stat-members",
    value: "100+",
    label: "Active Members",
    icon: "HeartHandshake",
  },
  {
    id: "stat-followers",
    value: "55+",
    label: "Community Followers",
    icon: "Network",
  },
];

export const PILLARS_DATA: ClubPillar[] = [
  {
    id: "pillar-learn",
    number: "01",
    title: "LEARN",
    description: "Workshops, sessions & resources to level up.",
    theme: "lime",
  },
  {
    id: "pillar-build",
    number: "02",
    title: "BUILD",
    description: "Hackathons, projects & real-world problem solving.",
    theme: "gray",
  },
  {
    id: "pillar-triumph",
    number: "03",
    title: "TRIUMPH",
    description: "Win competitions, get recognized, make impact.",
    theme: "dark",
  },
  {
    id: "pillar-support",
    number: "04",
    title: "SUPPORT",
    description: "Mentorship, networking & community growth.",
    theme: "dark-gray",
  },
];

export const UPCOMING_EVENTS: UpcomingEvent[] = [];

export const PAST_EVENTS: PastEvent[] = [];

export const TEAM_MEMBERS: TeamMember[] = [];
