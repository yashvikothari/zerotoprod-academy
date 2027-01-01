import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, resetStore } from '../helpers';

describe('app shell navigation', () => {
  beforeEach(resetStore);

  it('renders a desktop sidebar and a mobile bottom tab bar with the required destinations', async () => {
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    const sidebar = screen.getByRole('navigation', { name: 'Main' });
    const tabs = screen.getByRole('navigation', { name: 'Primary' });
    // Visibility is switched by CSS at the 1024px (lg) breakpoint.
    expect(sidebar.closest('aside')?.className).toMatch(/hidden.*lg:flex/);
    expect(tabs.className).toMatch(/lg:hidden/);
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Home', 'Roadmap', 'Labs', 'Tools', 'Me']);
    for (const name of ['Roadmap', 'Mini-Labs', 'Readiness Exam', 'Glossary'])
      expect(within(sidebar).getByRole('link', { name })).toBeInTheDocument();
    expect(
      within(sidebar).getAllByRole('link', {
        name: /Cloud Ops|DevSecOps|Cloud Security|SRE|Databases|DevOps/,
      }),
    ).toHaveLength(6);
  });

  it('has a skip link and one h1', async () => {
    renderApp('/glossary');
    await screen.findByRole('heading', { level: 1, name: 'Glossary' });
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute(
      'href',
      '#content',
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it.each([
    '/nope',
    '/tracks/nope',
    '/tracks/databases/nope',
    '/tracks/sre/slis-slos-error-budgets',
    '/tools/nope',
    '/labs/nope',
    '/glossary/nope',
  ])('renders Not Found for %s', async (path) => {
    renderApp(path);
    expect(
      await screen.findByRole('heading', { name: 'This page does not exist' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the dashboard' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
