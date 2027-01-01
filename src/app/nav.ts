import {
  BookOpen,
  Bookmark,
  FlaskConical,
  GraduationCap,
  Home,
  Map,
  User,
  Wrench,
  Layers,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const SIDEBAR_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/path', label: 'Roadmap', icon: Map },
  { to: '/tracks', label: 'Tracks', icon: Layers },
  { to: '/labs', label: 'Mini-Labs', icon: FlaskConical },
  { to: '/exam', label: 'Readiness Exam', icon: GraduationCap },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/glossary', label: 'Glossary', icon: BookOpen },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/me', label: 'Me', icon: User },
];

/** Below 1024px: five tabs only. Tracks live behind the Roadmap switcher; glossary and exam behind search and Home. */
export const BOTTOM_TABS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/path', label: 'Roadmap', icon: Map },
  { to: '/labs', label: 'Labs', icon: FlaskConical },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/me', label: 'Me', icon: User },
];
