import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  PawPrint,
  Pill,
  Scissors,
  Settings,
  Sparkles,
  UserRound,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/app/dashboard', icon: LayoutDashboard },
  { label: 'My Pets', to: '/app/pets', icon: PawPrint },
  { label: 'Care Routines', to: '/app/care', icon: ClipboardList },
  { label: 'Health Records', to: '/app/health', icon: Pill },
  { label: 'Grooming', to: '/app/grooming', icon: Scissors },
  { label: 'Appointments', to: '/app/appointments', icon: CalendarDays },
  { label: 'AI Care Planner', to: '/app/planner', icon: Sparkles },
  { label: 'Settings', to: '/app/settings', icon: Settings },
];

export const BRAND = {
  name: 'Pawly',
  tagline: 'Better care. Happier paws. Every day.',
};

export const PROFILE_PLACEHOLDER = {
  icon: UserRound,
  name: 'Pet parent',
};
