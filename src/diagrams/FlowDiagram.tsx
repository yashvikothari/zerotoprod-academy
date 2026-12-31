import { useEffect, useId, useMemo, useState } from 'react';
import { ScrollArea } from '../ui/ScrollArea';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { DiagramSpec, FlowNode } from '../content/schema';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Button } from '../ui/Button';

type FlowSpec = Extract<DiagramSpec, { kind: 'flow' }>;

const NODE_W = 156;
const NODE_H = 58;
const GAP_X = 48;
const GAP_Y = 52;
const PAD = 12;

const STROKE: Record<NonNullable<FlowNode['kind']>, string> = {
  actor: 'var(--accent)',
  service: 'var(--accent)',
  process: 'var(--border-strong)',
  data: 'var(--success)',
  decision: 'var(--warning)',
};

interface Placed extends FlowNode {
  x: number;
  y: number;
}

/** Clips the segment from the centre of `a` towards `b` at the rectangle edge of `a`. */
function edgePoint(a: Placed, b: Placed): { x: number; y: number } {
  const cx = a.x + NODE_W / 2;
  const cy = a.y + NODE_H / 2;
  const dx = b.x + NODE_W / 2 - cx;
  const dy = b.y + NODE_H / 2 - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const sx = dx === 0 ? Infinity : NODE_W / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : NODE_H / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}

export function FlowDiagram({ spec }: { spec: FlowSpec }) {
  const wide = useMediaQuery('(min-width: 640px)');
  const reduced = useReducedMotion();
  const titleId = useId();
  const descId = useId();
  const markerId = useId().replace(/:/g, '');
  const steps = useMemo(
    () =>
      [...new Set(spec.edges.flatMap((e) => (e.step !== undefined ? [e.step] : [])))].sort(
        (a, b) => a - b,
      ),
    [spec.edges],
  );
  const [active, setActive] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || reduced) return;
    const t = setInterval(() => {
      setActive((cur) => {
        const i = cur === null ? -1 : steps.indexOf(cur);
        if (i + 1 >= steps.length) {
          setPlaying(false);
          return cur;
        }
        return steps[i + 1] ?? null;
      });
    }, 1600);
    return () => clearInterval(t);
  }, [playing, reduced, steps]);

  const placed: Placed[] = spec.nodes.map((n) => {
    const row = wide ? n.row : n.col;
    const col = wide ? n.col : n.row;
    return { ...n, x: PAD + col * (NODE_W + GAP_X), y: PAD + row * (NODE_H + GAP_Y) };
  });
  const byId = new Map(placed.map((p) => [p.id, p]));
  const width = Math.max(...placed.map((p) => p.x + NODE_W)) + PAD;
  const height = Math.max(...placed.map((p) => p.y + NODE_H)) + PAD;
  const stepText = spec.steps ?? [];
  const move = (dir: 1 | -1) => {
    setPlaying(false);
    setActive((cur) => {
      const i = cur === null ? (dir === 1 ? -1 : steps.length) : steps.indexOf(cur);
      return steps[Math.min(steps.length - 1, Math.max(0, i + dir))] ?? null;
    });
  };

  return (
    <figure className="space-y-3">
      <ScrollArea
        label={`Diagram: ${spec.title}`}
        className="rounded-xl border border-border bg-bg p-2"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          className="mx-auto block h-auto"
          style={{ maxWidth: width, minWidth: Math.min(width, 300) }}
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
        >
          <title id={titleId}>{spec.title}</title>
          <desc id={descId}>{spec.description}</desc>
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--text-muted)' }} />
            </marker>
            <marker
              id={`${markerId}-on`}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: 'var(--accent)' }} />
            </marker>
          </defs>
          {spec.edges.map((e, i) => {
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b) return null;
            const p1 = edgePoint(a, b);
            const p2 = edgePoint(b, a);
            const on = active !== null && e.step === active;
            const dim = active !== null && !on;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const label =
              e.step !== undefined ? `${e.step}${e.label ? ` ${e.label}` : ''}` : e.label;
            return (
              <g key={i} style={{ opacity: dim ? 0.35 : 1 }}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth={on ? 3 : 1.6}
                  style={{ stroke: on ? 'var(--accent)' : 'var(--text-muted)' }}
                  markerEnd={`url(#${on ? `${markerId}-on` : markerId})`}
                />
                {label && (
                  <g>
                    <rect
                      x={mx - label.length * 3.4 - 4}
                      y={my - 10}
                      width={label.length * 6.8 + 8}
                      height={18}
                      rx={4}
                      style={{ fill: 'var(--bg)' }}
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize={11}
                      style={{
                        fill: on ? 'var(--accent)' : 'var(--text-muted)',
                        fontWeight: on ? 700 : 500,
                      }}
                    >
                      {label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {placed.map((n) => (
            <g key={n.id}>
              <rect
                x={n.x}
                y={n.y}
                width={NODE_W}
                height={NODE_H}
                rx={n.kind === 'data' ? 4 : 10}
                strokeWidth={1.6}
                strokeDasharray={n.kind === 'data' ? '5 3' : undefined}
                style={{ fill: 'var(--surface-2)', stroke: STROKE[n.kind ?? 'process'] }}
              />
              <text
                x={n.x + NODE_W / 2}
                y={n.y + (n.sublabel ? 25 : 34)}
                textAnchor="middle"
                fontSize={13}
                style={{ fill: 'var(--text)', fontWeight: 600 }}
              >
                {n.label}
              </text>
              {n.sublabel && (
                <text
                  x={n.x + NODE_W / 2}
                  y={n.y + 43}
                  textAnchor="middle"
                  fontSize={11}
                  style={{ fill: 'var(--text-muted)' }}
                >
                  {n.sublabel}
                </text>
              )}
            </g>
          ))}
        </svg>
      </ScrollArea>
      {steps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => move(-1)}
            disabled={active === steps[0]}
            icon={<ChevronLeft size={16} aria-hidden="true" />}
          >
            Previous step
          </Button>
          {!reduced && (
            <Button
              size="sm"
              onClick={() => {
                if (!playing && (active === null || active === steps[steps.length - 1]))
                  setActive(steps[0] ?? null);
                setPlaying((p) => !p);
              }}
              icon={
                playing ? (
                  <Pause size={16} aria-hidden="true" />
                ) : (
                  <Play size={16} aria-hidden="true" />
                )
              }
            >
              {playing ? 'Pause' : 'Play walkthrough'}
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => move(1)}
            disabled={active === steps[steps.length - 1]}
            icon={<ChevronRight size={16} aria-hidden="true" />}
          >
            Next step
          </Button>
          {active !== null && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPlaying(false);
                setActive(null);
              }}
            >
              Show all
            </Button>
          )}
        </div>
      )}
      {stepText.length > 0 && (
        <figcaption>
          <ol className="space-y-1.5 text-sm">
            {stepText.map((s) => (
              <li
                key={s.step}
                aria-current={active === s.step ? 'step' : undefined}
                className={`flex gap-2 rounded-lg px-2 py-1 ${active === s.step ? 'bg-surface-2 text-text' : 'text-muted'}`}
              >
                <span className="font-mono font-semibold text-accent">{s.step}.</span>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </figcaption>
      )}
    </figure>
  );
}
