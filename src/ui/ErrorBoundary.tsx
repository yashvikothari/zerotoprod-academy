import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  label?: string;
}
interface State {
  error: Error | null;
}

/** Catches render and chunk-load errors so one broken section never blanks the app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Section failed to render', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk =
      /Failed to fetch dynamically imported module|Loading chunk|Importing a module script failed/i.test(
        this.state.error.message,
      );
    return (
      <div role="alert" className="rounded-xl border border-danger bg-surface p-4">
        <p className="font-semibold text-danger">
          {this.props.label ?? 'This section'} could not be displayed.
        </p>
        <p className="mt-1 text-sm text-muted">
          {chunk
            ? 'A new version may have been deployed, or the network dropped.'
            : this.state.error.message}
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="min-h-11 rounded-lg border border-border-strong px-4"
            onClick={() => (chunk ? window.location.reload() : this.setState({ error: null }))}
          >
            {chunk ? 'Reload page' : 'Try again'}
          </button>
        </div>
      </div>
    );
  }
}
