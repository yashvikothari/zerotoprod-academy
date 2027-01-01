import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../src/store';
import { renderApp, resetStore } from '../helpers';

describe('dashboard', () => {
  beforeEach(resetStore);

  it('shows the next lesson, where-am-I bar, PRS coverage badge and first-run welcome', async () => {
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Welcome to ZeroToProd Academy')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Linux Fundamentals: Processes, Ports, Permissions, systemd',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of 30/)).toBeInTheDocument();
    expect(screen.getByText('6 of 6 tracks live')).toBeInTheDocument();
    expect(screen.queryAllByText(/Coming in Sprint/)).toHaveLength(0);
    expect(screen.getByText('Stage 1 of 6: Foundation')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Production Readiness Score 0 out of 100/ }),
    ).toBeInTheDocument();
  });

  it('switches the roadmap between the stage ladder and the six tracks', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    const roadmap = screen.getByRole('region', { name: 'Mastery roadmap' });
    expect(within(roadmap).getByText('Containers & GitOps')).toBeInTheDocument();
    await user.click(within(roadmap).getByRole('button', { name: '6 Tracks (By Domain)' }));
    expect(useAppStore.getState().settings.navMode).toBe('tracks');
    expect(
      screen.getByRole('img', { name: /Databases & Storage: 0 of 8 lessons complete, 0%/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Site Reliability Engineering: 0 of 4 lessons complete/ }),
    ).toBeInTheDocument();
  });

  it('lists every Cloud Ops lesson as a link on its track page', async () => {
    renderApp('/tracks/cloud-ops');
    await screen.findByRole('heading', { level: 1, name: 'Cloud Ops & Networking' });
    expect(screen.getByRole('link', { name: /VPCs, Subnets & CIDR Math/ })).toHaveAttribute(
      'href',
      '/tracks/cloud-ops/vpc-cidr',
    );
  });
});
