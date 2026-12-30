import {
  Activity,
  Cloud,
  Database,
  Lock,
  Rocket,
  ShieldCheck,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { IconName, TrackId } from '../content/schema';

const MAP: Record<IconName, ComponentType<LucideProps>> = {
  database: Database,
  rocket: Rocket,
  cloud: Cloud,
  'shield-check': ShieldCheck,
  lock: Lock,
  activity: Activity,
};

export function TrackIcon({ name, ...rest }: { name: IconName } & LucideProps) {
  const Icon = MAP[name];
  return <Icon aria-hidden="true" {...rest} />;
}

export function trackColor(id: TrackId): string {
  return `var(--track-${id})`;
}
