// /share/:token – the page a client sees when they open a share link.
// It is public: it sits outside the internal app shell, so no staff menu is shown.
//
// Steps the page goes through:
//   1. Ask the server whether the link is valid and whether it needs a password.
//   2. If it does, show the password box. A right password gives a short-lived access token.
//   3. Load the project summary (title, status, dates, client) and show it.
// The server only sends the safe summary, so no tasks, equipment or notes are ever shown.

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import Icon from '../../shared/ui/Icon.jsx';
import { formatDate, formatDateRange, statusLabel, typeLabel } from '../m1-projects/labels.js';
import ClientAvatar from '../m1-projects/components/ClientAvatar.jsx';

const STEPS = ['planning', 'active', 'delivered'];

export default function SharedPage() {
  const { token } = useParams();
  const [phase, setPhase] = useState('checking'); // checking | locked | open | expired | missing | error
  const [message, setMessage] = useState('');
  const [access, setAccess] = useState(null);
  const [project, setProject] = useState(null);

  // Load the project once we know we may see it.
  async function loadProject(accessToken) {
    try {
      const data = await api.get(`/api/shared/${token}/project`, {
        headers: accessToken ? { 'X-Share-Access': accessToken } : {},
      });
      setProject(data);
      setPhase('open');
    } catch (err) {
      if (err.status === 401) {
        setPhase('locked');
      } else {
        setMessage(err.message);
        setPhase(err.status === 404 ? 'missing' : 'error');
      }
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const info = await api.get(`/api/shared/${token}`);
        if (cancelled) return;
        if (info.requires_password) setPhase('locked');
        else await loadProject(null);
      } catch (err) {
        if (cancelled) return;
        setMessage(err.message);
        setPhase(err.status === 410 ? 'expired' : err.status === 404 ? 'missing' : 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (phase === 'checking') {
    return <Shell><p className="shared-muted">Opening your link…</p></Shell>;
  }

  if (phase === 'expired' || phase === 'missing' || phase === 'error') {
    const title = { expired: 'This link has expired', missing: 'Link not found', error: 'Something went wrong' }[phase];
    return (
      <Shell>
        <div className="shared-state">
          <span className="shared-state-icon"><Icon name="alert" size={24} /></span>
          <h1>{title}</h1>
          <p>{message || 'Ask the iBrand team for a new link.'}</p>
        </div>
      </Shell>
    );
  }

  if (phase === 'locked') {
    return (
      <Shell>
        <PasswordGate
          token={token}
          onUnlocked={(accessToken) => {
            setAccess(accessToken);
            loadProject(accessToken);
          }}
        />
      </Shell>
    );
  }

  const brand = project.client?.brand_colors?.primary ?? '#e30613';
  const brandSecond = project.client?.brand_colors?.secondary ?? '#0d1117';
  const current = STEPS.indexOf(project.status);

  return (
    <Shell>
      <article className="shared-card">
        <header className="shared-hero" style={{ background: `linear-gradient(135deg, ${brand}, ${brandSecond})` }}>
          <div>
            <span className="shared-client">
              <ClientAvatar client={project.client} size={56} />
              <span>{project.client?.name}</span>
            </span>
            <p className="shared-kicker">{project.is_published ? 'Case study' : 'Project progress'} · {typeLabel(project.type)}</p>
            <h1>{project.title}</h1>
          </div>
        </header>

        <section className="shared-body">
          <div className="shared-status">
            <p className="shared-label">Where things stand</p>
            <ol className="shared-steps">
              {STEPS.map((step, i) => {
                const state = project.status === 'archived' ? 'done' : i < current ? 'done' : i === current ? 'current' : 'todo';
                return (
                  <li key={step} className={`is-${state}`}>
                    <span className="shared-step-dot">{state === 'done' ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}</span>
                    <span>{statusLabel(step)}</span>
                  </li>
                );
              })}
            </ol>
            <p className="shared-now">
              Currently <strong>{statusLabel(project.status).toLowerCase()}</strong>
              {project.is_published && ' · published as a case study'}
            </p>
          </div>

          <dl className="shared-facts">
            <div>
              <dt>Dates</dt>
              <dd>{formatDateRange(project.start_date, project.end_date)}</dd>
            </div>
            <div>
              <dt>Start</dt>
              <dd>{formatDate(project.start_date)}</dd>
            </div>
            <div>
              <dt>Finish</dt>
              <dd>{formatDate(project.end_date)}</dd>
            </div>
          </dl>
        </section>

        <footer className="shared-foot">
          Shared by iBrand Project & Case Center. This page updates when the team changes the project.
        </footer>
      </article>
      {access && <span hidden />}
    </Shell>
  );
}

// The password box. Shows a clear message when the password is wrong.
function PasswordGate({ token, onUnlocked }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { access_token } = await api.post(`/api/shared/${token}/unlock`, { password });
      onUnlocked(access_token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="shared-gate" onSubmit={submit}>
      <span className="shared-state-icon"><Icon name="lock" size={22} /></span>
      <h1>This page is protected</h1>
      <p>Enter the password you were sent to see the project.</p>
      <input
        type="password"
        className="input"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        autoFocus
        aria-label="Password"
        aria-invalid={Boolean(error)}
      />
      {error && <p className="shared-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary shared-submit" disabled={busy || !password}>
        {busy ? 'Checking…' : 'Open project'}
      </button>
    </form>
  );
}

function Shell({ children }) {
  return (
    <main className="shared-shell">
      <div className="shared-inner">{children}</div>
    </main>
  );
}
