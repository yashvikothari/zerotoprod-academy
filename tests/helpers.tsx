import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';
import { AppRoutes } from '../src/app/AppRoutes';
import { useAppStore } from '../src/store';
import { initialPersistedState } from '../src/store/persistSchema';

export function resetStore() {
  useAppStore.setState({ ...initialPersistedState(), lastVisited: undefined });
}

export function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

export function renderWithRouter(ui: ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}
