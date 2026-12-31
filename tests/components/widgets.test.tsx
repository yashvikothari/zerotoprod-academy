import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WidgetHost } from '../../src/features/shared/WidgetHost';
import { useAppStore } from '../../src/store';
import { WIDGETS } from '../../src/widgets/registry';
import { renderWithRouter, resetStore } from '../helpers';

/** Changes one control in a generic way. */
function poke(el: HTMLElement) {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') fireEvent.click(el);
    else if (el.type === 'range') {
      const next =
        Number(el.value) + Number(el.step || 1) <= Number(el.max)
          ? Number(el.value) + Number(el.step || 1)
          : Number(el.min);
      fireEvent.change(el, { target: { value: String(next) } });
    } else {
      fireEvent.change(el, { target: { value: 'ls' } });
      const form = el.closest('form');
      if (form) fireEvent.submit(form);
    }
  } else if (el instanceof HTMLSelectElement) {
    const next = [...el.options].find((o) => o.value !== el.value);
    if (next) fireEvent.change(el, { target: { value: next.value } });
  } else if (el instanceof HTMLTextAreaElement) {
    fireEvent.change(el, { target: { value: 'FROM node:20-alpine\nUSER node\n' } });
  } else fireEvent.click(el);
}

/** Every widget must mount, show its frame controls, and report learner interaction. */
describe.each(WIDGETS.map((w) => [w.id, w.title] as const))('widget %s', (id, title) => {
  beforeEach(resetStore);

  it('renders and calls onInteract when the learner changes something', async () => {
    const onInteract = vi.fn();
    renderWithRouter(<WidgetHost widgetId={id} mode="lesson" onInteract={onInteract} />);
    const region = await screen.findByRole('region', { name: title }, { timeout: 5000 });
    expect(within(region).getByRole('button', { name: /Reset/ })).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: /Model limits/ })).toBeInTheDocument();
    const candidates: HTMLElement[] = [
      ...within(region).queryAllByRole('slider').slice(0, 3),
      ...within(region).queryAllByRole('checkbox').slice(0, 4),
      ...within(region).queryAllByRole('textbox').slice(0, 2),
      ...within(region).queryAllByRole('combobox').reverse().slice(0, 3),
      ...within(region)
        .queryAllByRole('button')
        .filter((b) => b.hasAttribute('aria-pressed'))
        .slice(0, 3),
      ...within(region)
        .queryAllByRole('button')
        .filter((b) => !/Reset|Copy inputs|Paste inputs|Model limits|hint|data table/i.test(b.textContent ?? ''))
        .slice(0, 2),
    ];
    for (const el of candidates) {
      if (onInteract.mock.calls.length > 0) break;
      poke(el);
    }
    expect(onInteract).toHaveBeenCalled();
    expect(useAppStore.getState().toolState[id]).toBeDefined();
  });
});
