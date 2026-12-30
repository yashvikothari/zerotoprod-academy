import type { WidgetMeta } from './types';
import {
  DEFAULT_QUERY_PLAN_STATE,
  queryPlanStateSchema,
} from './databases/queryPlanAnalyzer.state';

/**
 * Every interactive widget, by id. Components are lazy-loaded so each widget is its own chunk.
 * `standaloneTool: true` lists the widget in the Tools Hub.
 */
export const WIDGETS: WidgetMeta[] = [
  {
    id: 'query-plan-analyzer',
    trackId: 'databases',
    title: 'Query Plan Analyzer',
    description:
      'See when PostgreSQL picks Seq Scan, Index Scan, Index Only Scan or Bitmap Heap Scan, and why.',
    lessonRef: 'databases/indexes-query-plans',
    standaloneTool: true,
    stateSchema: queryPlanStateSchema,
    defaultState: DEFAULT_QUERY_PLAN_STATE,
    load: () => import('./databases/QueryPlanAnalyzer'),
  },
];

export function getWidget(id: string | undefined): WidgetMeta | undefined {
  return WIDGETS.find((w) => w.id === id);
}
