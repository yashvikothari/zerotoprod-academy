import type { DiagramSpec } from '../content/schema';
import { FlowDiagram } from './FlowDiagram';

/** Renders any diagram spec. Custom diagrams register here by componentId as later lessons need them. */
export function Diagram({ spec }: { spec: DiagramSpec }) {
  if (spec.kind === 'flow') return <FlowDiagram spec={spec} />;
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
