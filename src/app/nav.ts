import { BookOpen, Bookmark, Home, Map, User, Wrench, Layers, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const SIDEBAR_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/path', label: 'Start from Zero', icon: Map },
  { to: '/tracks', label: 'Tracks', icon: Layers },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/glossary', label: 'Glossary', icon: BookOpen },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/me', label: 'Me', icon: User },
];

export const BOTTOM_TABS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/tracks', label: 'Tracks', icon: Layers },
  { to: '/tools', label: 'Tools', icon: Wrench },
  { to: '/glossary', label: 'Glossary', icon: BookOpen },
  { to: '/me', label: 'Me', icon: User },
];
