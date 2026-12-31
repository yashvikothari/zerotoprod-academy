import { useWidgetState } from '../../src/hooks/useWidgetState';
import type { WidgetProps } from '../../src/widgets/types';
import { WidgetFrame } from '../../src/widgets/common/WidgetFrame';
import { fixtureStateSchema } from './fixtureTrack';

/** A minimal widget used only to prove that a new track needs no UI changes. */
export default function FixtureWidget({ onInteract }: WidgetProps) {
  const [s, setS, reset] = useWidgetState('error-budget-meter', fixtureStateSchema, { slo: 99.9 });
  return (
    <WidgetFrame
      title="Error Budget Meter"
      state={s}
      schema={fixtureStateSchema}
      onApply={setS}
      onReset={reset}
      liveSummary={`SLO ${s.slo}%`}
      modelLimits={<p>Fixture only.</p>}
    >
      <button
        type="button"
        onClick={() => {
          setS({ slo: 99.99 });
          onInteract();
        }}
      >
        Tighten SLO
      </button>
      <p>Monthly error budget: {((100 - s.slo) * 432).toFixed(1)} minutes</p>
    </WidgetFrame>
  );
}
