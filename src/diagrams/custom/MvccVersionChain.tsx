import { useId, useState } from 'react';
import { Button } from '../../ui/Button';
import { ScrollArea } from '../../ui/ScrollArea';

interface VersionBox {
  label: string;
  items: number;
  xmin: number;
  xmax: number | null;
}

const VERSIONS: VersionBox[] = [
  { label: 'v1', items: 2, xmin: 100, xmax: 205 },
  { label: 'v2', items: 3, xmin: 205, xmax: 230 },
  { label: 'v3', items: 4, xmin: 230, xmax: null },
];

type Reader = 'old' | 'new';

/**
 * Custom diagram: the version chain of one cart row, with xmin/xmax transaction ids, and which
 * version a reader sees depending on its snapshot. Also shows what vacuum may remove.
 */
export function MvccVersionChain({ title, description }: { title: string; description: string }) {
  const [reader, setReader] = useState<Reader>('old');
  const titleId = useId();
  const descId = useId();
  // The "old" reader's snapshot is transaction 200: it started before both updates.
  const snapshot = reader === 'old' ? 200 : 240;
  const visible = (v: VersionBox) => v.xmin <= snapshot && (v.xmax === null || v.xmax > snapshot);
  const removable = (v: VersionBox) => v.xmax !== null && (reader === 'new' || v.xmax <= 200);
  const W = 600;
  const H = 190;
  return (
    <figure className="space-y-3">
      <ScrollArea label={`Diagram: ${title}`} className="rounded-xl border border-border bg-bg p-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          className="mx-auto block h-auto"
          style={{ maxWidth: W, minWidth: 300 }}
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
        >
          <title id={titleId}>{title}</title>
          <desc
            id={descId}
          >{`${description} Currently showing a reader with snapshot ${snapshot}: it sees ${VERSIONS.filter(
            visible,
          )
            .map((v) => v.label)
            .join(', ')}.`}</desc>
          {VERSIONS.map((v, i) => {
            const x = 20 + i * 195;
            const on = visible(v);
            const dead = v.xmax !== null;
            return (
              <g key={v.label}>
                <rect
                  x={x}
                  y={30}
                  width={170}
                  height={90}
                  rx={10}
                  strokeWidth={on ? 3 : 1.5}
                  strokeDasharray={dead ? '6 4' : undefined}
                  style={{
                    fill: 'var(--surface-2)',
                    stroke: on ? 'var(--accent)' : dead ? 'var(--danger)' : 'var(--success)',
                  }}
                />
                <text
                  x={x + 12}
                  y={54}
                  fontSize={14}
                  style={{ fill: 'var(--text)', fontWeight: 700 }}
                >
                  cart 7 · {v.label}
                </text>
                <text x={x + 12} y={76} fontSize={12} style={{ fill: 'var(--text)' }}>
                  items = {v.items}
                </text>
                <text x={x + 12} y={96} fontSize={11} style={{ fill: 'var(--text-muted)' }}>
                  xmin {v.xmin} · xmax {v.xmax ?? '-'}
                </text>
                <text
                  x={x + 12}
                  y={113}
                  fontSize={11}
                  style={{ fill: dead ? 'var(--danger)' : 'var(--success)' }}
                >
                  {dead
                    ? removable(v)
                      ? 'dead: vacuum may remove'
                      : 'dead: still needed'
                    : 'live'}
                </text>
                {i < VERSIONS.length - 1 && (
                  <line
                    x1={x + 170}
                    y1={75}
                    x2={x + 195}
                    y2={75}
                    strokeWidth={2}
                    style={{ stroke: 'var(--text-muted)' }}
                  />
                )}
                {on && (
                  <text
                    x={x + 85}
                    y={150}
                    textAnchor="middle"
                    fontSize={12}
                    style={{ fill: 'var(--accent)', fontWeight: 600 }}
                  >
                    ▲ reader sees this
                  </text>
                )}
              </g>
            );
          })}
          <text x={20} y={180} fontSize={11} style={{ fill: 'var(--text-muted)' }}>
            Updates by transactions 205 and 230. Reader snapshot: {snapshot}.
          </text>
        </svg>
      </ScrollArea>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a reader">
        <Button
          size="sm"
          variant={reader === 'old' ? 'primary' : 'secondary'}
          aria-pressed={reader === 'old'}
          onClick={() => setReader('old')}
        >
          Reader that started before the updates
        </Button>
        <Button
          size="sm"
          variant={reader === 'new' ? 'primary' : 'secondary'}
          aria-pressed={reader === 'new'}
          onClick={() => setReader('new')}
        >
          Reader that started after them
        </Button>
      </div>
      <figcaption className="text-sm text-muted">
        xmin is the transaction that created a version; xmax is the one that replaced it. A reader
        sees a version if it was created before its snapshot and not yet replaced. While the old
        reader is open, v2 cannot be removed even though nobody else needs it.
      </figcaption>
    </figure>
  );
}
