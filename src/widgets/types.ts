import type { ComponentType } from 'react';
import type { ZodType, ZodTypeDef } from 'zod';
import type { LessonRef, TrackId } from '../content/schema';

export interface WidgetProps {
  mode: 'lesson' | 'tool';
  /** Called on every user interaction. The host records first use (XP, completion rule). */
  onInteract: () => void;
}

export interface WidgetMeta<S = unknown> {
  id: string;
  trackId: TrackId;
  title: string;
  description: string;
  lessonRef: LessonRef;
  standaloneTool: boolean;
  stateSchema: ZodType<S, ZodTypeDef, unknown>;
  defaultState: S;
  load: () => Promise<{ default: ComponentType<WidgetProps> }>;
}
