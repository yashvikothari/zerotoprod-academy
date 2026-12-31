import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, resetStore } from '../helpers';

describe('dashboard', () => {
  beforeEach(resetStore);

  it('shows the roadmap, next lesson, PRS coverage badge and first-run welcome', async () => {
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Welcome to ZeroToProd Academy')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Linux Fundamentals: Processes, Ports, Permissions, systemd',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of 16/)).toBeInTheDocument();
    expect(screen.getByText(/of 6 tracks live/)).toBeInTheDocument();
    expect(screen.getAllByText(/Coming in Sprint [23]/)).toHaveLength(4);
    expect(
      screen.getByRole('img', { name: /Production Readiness Score 0 out of 100/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Databases & Storage: 0 of 8 lessons complete, 0%/ }),
    ).toBeInTheDocument();
  });

  it('shows a planned track outline without broken links', async () => {
    renderApp('/tracks/cloud-ops');
    await screen.findByRole('heading', { level: 1, name: 'Cloud Ops' });
    expect(screen.getByText(/VPC & CIDR subnetting/)).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: /VPC & CIDR/ })).toHaveLength(0);
  });
});
