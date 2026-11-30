import { loadAll, useData } from '../shared/dataStore.js';
import Icon from '../shared/ui/Icon.jsx';

// Shows the pages only after the data has arrived from the server.
// Shows a clear message with a Retry button if the server can't be reached.
export default function DataGate({ children }) {
  const { ready, loadError } = useData();

  if (!ready && loadError) {
    return (
      <div className="page">
        <section className="gate card">
          <span className="gate-icon gate-icon-error">
            <Icon name="alert" size={24} />
          </span>
          <h1>Can't reach the iBrand server</h1>
          <p className="muted">{loadError}</p>
          <p className="muted">Make sure the backend is running on port 4000, then try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => loadAll()}>
            <Icon name="arrowRight" size={16} />
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="page">
        <section className="gate card" aria-busy="true">
          <span className="gate-spinner" aria-hidden="true" />
          <h1>Loading your workspace…</h1>
          <p className="muted">This only takes a moment.</p>
        </section>
      </div>
    );
  }

  return children;
}
