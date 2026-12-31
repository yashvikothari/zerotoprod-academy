import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Button } from '../../ui/Button';

/**
 * Drives a time-stepped simulator. Autoplay is off when reduced motion is requested:
 * the learner steps manually instead.
 */
export function useStepper(onStep: () => boolean, intervalMs = 600) {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  useEffect(() => {
    if (!playing || reduced) return;
    const t = setInterval(() => {
      if (!stepRef.current()) setPlaying(false);
    }, intervalMs / speed);
    return () => clearInterval(t);
  }, [playing, reduced, intervalMs, speed]);
  return { playing: playing && !reduced, setPlaying, speed, setSpeed, reduced };
}

export function StepControls({
  stepper,
  onStep,
  onReset,
  atEnd,
}: {
  stepper: ReturnType<typeof useStepper>;
  onStep: () => void;
  onReset: () => void;
  atEnd: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!stepper.reduced && (
        <Button
          size="sm"
          variant="primary"
          disabled={atEnd}
          onClick={() => stepper.setPlaying(!stepper.playing)}
          icon={
            stepper.playing ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )
          }
        >
          {stepper.playing ? 'Pause' : 'Play'}
        </Button>
      )}
      <Button
        size="sm"
        disabled={atEnd}
        onClick={onStep}
        icon={<StepForward size={16} aria-hidden="true" />}
      >
        Step
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={onReset}
        icon={<RotateCcw size={16} aria-hidden="true" />}
      >
        Restart
      </Button>
      {!stepper.reduced && (
        <label className="flex items-center gap-2 text-sm">
          Speed
          <select
            className="min-h-9 rounded border border-border-strong bg-bg px-2"
            value={stepper.speed}
            onChange={(e) => stepper.setSpeed(Number(e.target.value))}
          >
            <option value={0.5}>0.5x</option>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={4}>4x</option>
          </select>
        </label>
      )}
    </div>
  );
}
