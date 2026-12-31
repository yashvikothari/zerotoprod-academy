import type { ComponentType } from 'react';
import type { DiagramSpec } from '../content/schema';
import { FlowDiagram } from './FlowDiagram';
import { MvccVersionChain } from './custom/MvccVersionChain';

/** Bespoke diagrams, registered by the componentId used in lesson content. */
export const CUSTOM_DIAGRAMS: Record<
  string,
  ComponentType<{ title: string; description: string }>
> = {
  'mvcc-version-chain': MvccVersionChain,
};

/** Renders any diagram spec. */
export function Diagram({ spec }: { spec: DiagramSpec }) {
  if (spec.kind === 'flow') return <FlowDiagram spec={spec} />;
  const Custom = CUSTOM_DIAGRAMS[spec.componentId];
  if (Custom) return <Custom title={spec.title} description={spec.description} />;
  return (
    <div
      role="img"
      aria-label={`${spec.title}. ${spec.description}`}
      className="rounded-xl border border-border p-4"
    >
      <p className="font-semibold">{spec.title}</p>
      <p className="text-muted">{spec.description}</p>
    </div>
  );
}
