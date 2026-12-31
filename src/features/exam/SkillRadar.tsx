import { TRACK_IDS } from '../../content/schema';
import { getTrack } from '../../content/registry';
import { radarPoints, type Axes } from '../../domain/exam';

const W = 480;
const H = 340;
const CX = W / 2;
const CY = H / 2;
const R = 110;

/** Six-axis SVG skill radar, one axis per track. The data table below it carries the same numbers. */
export function SkillRadar({ axes, previous }: { axes: Axes; previous?: Axes }) {
  const values = TRACK_IDS.map((t) => axes[t]);
  const pts = radarPoints(values, R, CX, CY);
  const prev = previous ? radarPoints(TRACK_IDS.map((t) => previous[t]), R, CX, CY) : null;
  const spokes = radarPoints(TRACK_IDS.map(() => 100), R, CX, CY);
  const labels = radarPoints(TRACK_IDS.map(() => 100), R + 18, CX, CY);
  const rings = [25, 50, 75, 100];
  const summary = TRACK_IDS.map((t) => `${getTrack(t)?.shortTitle} ${axes[t]}%`).join(', ');
  return (
    <figure className="mx-auto max-w-lg">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Skill radar: ${summary}`}>
        {rings.map((r) => (
          <polygon
            key={r}
            points={radarPoints(values.map(() => r), R, CX, CY).map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={1}
          />
        ))}
        {spokes.map(([x, y], i) => (
          <line key={`axis-${TRACK_IDS[i]}`} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--color-border)" strokeWidth={1} />
        ))}
        {prev && (
          <polygon
            points={prev.map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke="var(--color-muted)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
          />
        )}
        <polygon
          points={pts.map((p) => p.join(',')).join(' ')}
          fill="var(--color-accent)"
          fillOpacity={0.25}
          stroke="var(--color-accent)"
          strokeWidth={2}
        />
        {pts.map(([x, y], i) => (
          <circle key={`pt-${TRACK_IDS[i]}`} cx={x} cy={y} r={3.5} fill="var(--color-accent)" />
        ))}
        {labels.map(([x, y], i) => {
          const t = TRACK_IDS[i]!;
          const anchor = Math.abs(x - CX) < 4 ? 'middle' : x > CX ? 'start' : 'end';
          const dy = y < CY - 4 ? -14 : y > CY + 4 ? 4 : -5;
          return (
            <text key={`label-${t}`} x={x} y={y + dy} textAnchor={anchor} fontSize={12} fill="var(--color-text)" aria-hidden="true">
              <tspan x={x} dy="0">{getTrack(t)?.shortTitle}</tspan>
              <tspan x={x} dy="14" fontWeight={700}>{axes[t]}%</tspan>
            </text>
          );
        })}
      </svg>
      {prev && <figcaption className="text-center text-xs text-muted">Dashed outline: your previous attempt.</figcaption>}
    </figure>
  );
}
