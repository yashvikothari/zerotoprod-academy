import { ButtonLink } from '../../ui/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Not found');
  return (
    <div className="py-12 text-center">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold">This page does not exist</h1>
      <p className="mt-2 text-muted">
        The link may be old, or the lesson may not be published yet.
      </p>
      <ButtonLink variant="primary" to="/" className="mt-6">
        Back to the dashboard
      </ButtonLink>
    </div>
  );
}
