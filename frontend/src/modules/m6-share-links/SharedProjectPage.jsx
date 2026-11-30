// /s/:token – the page a client sees when they open a share link.
// It is public: no sidebar, no login. It shows only what the server sends for this project.
//
// Steps the page goes through:
//   1. Ask the server whether the link is valid, and whether it needs a password.
//   2. If it does, show a password form. The server answers with a short-lived access token.
//   3. Load the project view with that token (sent in a header, never in the web address).

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../shared/api.js';
import Icon from '../../shared/ui/Icon.jsx';
import { formatDate } from '../m1-projects/labels.js';
import './shares.css';

const STEPS = [
  { key: 'planning', label: 'Planning' },
  { key: 'active', label: 'In progress' },
  { key: 'delivered', label: 'Delivered' },
];

// Access tokens are remembered for this tab only (sessionStorage), so a refresh doesn't
// ask for the password again, but closing the tab does.
const tokenKey = (token) => `ipcc.share.${token}`;

export default function SharedProjectPage() {
  const { token } = useParams();
  const [phase, setPhase] = useState('checking'); // checking | password | ready | gone | error
  const [message, setMessage] = useState('');
  const [access, setAccess] = useState(() => sessionStorage.getItem(tokenKey(token)));
  const [project, setProject] = useState(null);

  // Step 1: is the link valid, and does it need a password?
  useEffect(() => {
    let cancelled = false;
    setPhase('checking');
    api.get(`/api/shared/${token}`)
      .then((info) => {
        if (cancelled) return;
        setPhase(info.requires_password && !access ? 'password' : 'loading');
      })
      .catch((err) => {
        if (cancelled) return;
        setMessage(err.message);
        setPhase(err.status === 410 || err.status === 404 ? 'gone' : 'error');
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Step 3: load the project view once we can see it.
  useEffect(() => {
    if (phase !== 'loading' && phase !== 'ready') return;
    let cancelled = false;
    api.get(`/api/shared/${token}/project`, access ? { 'X-Share-Access': access } : undefined)
      .then((data) => {
        if (cancelled) return;
        setProject(data);
        setPhase('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        // The saved access token may have expired. Ask for the password again.
        if (err.status === 401) {
          sessionStorage.removeItem(tokenKey(token));
          setAccess(null);
          setPhase('password');
          return;
        }
        setMessage(err.message);
        setPhase(err.status === 410 || err.status === 404 ? 'gone' : 'error');
      });
    return () => { cancelled = true; };
  }, [phase, token, access]);

  if (phase === 'checking' || phase === 'loading') {
    return <Shell><p className="share-note">Loading…</p></Shell>;
  }

  if (phase === 'gone' || phase === 'error') {
    return (
      <Shell>
        <div className="share-card share-card-center">
          <span className="share-badge-icon"><Icon name="alert" size={22} /></span>
          <h1>{phase === 'gone' ? "This link isn't working" : 'Something went wrong'}</h1>
          <p className="muted">{message}</p>
          <p className="muted">Ask the iBrand team for a new link.</p>
        </div>
      </Shell>
    );
  }

  if (phase === 'password') {
    return <Shell><PasswordGate token={token} onUnlocked={(value) => { sessionStorage.setItem(tokenKey(token), value); setAccess(value); setPhase('loading'); }} /></Shell>;
  }

  // phase === 'ready'
  const brand = project.client.brand_colors;
  const stepIndex = STEPS.findIndex((s) => s.key === project.status);

  return (
    <Shell>
      <article className="share-card">
        <header className="share-hero" style={{ background: `linear-gradient(120deg, ${brand.primary}, ${brand.secondary})` }}>
          <span className="share-logo">
            {project.client.logo_url
              ? <img src={project.client.logo_url} alt="" />
              : <span>{initials(project.client.name)}</span>}
          </span>
          <div>
            <p className="share-eyebrow">Project progress for {project.client.name}</p>
            <h1>{project.title}</h1>
          </div>
        </header>

        <section className="share-body">
          <ol className="share-steps" aria-label="Project status">
            {STEPS.map((step, i) => {
              const state = i < stepIndex ? 'done' : i === stepIndex ? 'current' : 'todo';
              return (
                <li key={step.key} className={`share-step-item is-${state}`}>
                  <span className="share-step-dot">{state === 'done' ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}</span>
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ol>

          <dl className="share-facts">
            <div><dt>Current status</dt><dd>{STEPS.find((s) => s.key === project.status)?.label ?? 'Archived'}</dd></div>
            <div><dt>Starts</dt><dd>{formatDate(project.start_date)}</dd></div>
            <div><dt>Ends</dt><dd>{formatDate(project.end_date)}</dd></div>
          </dl>
        </section>

        <footer className="share-foot">
          <span>Shared by iBrand Project & Case Center</span>
          <span className="muted">Read-only view</span>
        </footer>
      </article>
    </Shell>
  );
}

function PasswordGate({ token, onUnlocked }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (!password) return setError('Enter the password.');
    setBusy(true);
    setError(null);
    try {
      const result = await api.post(`/api/shared/${token}/unlock`, { password });
      onUnlocked(result.access_token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="share-card share-card-center share-gate" onSubmit={submit} noValidate>
      <span className="share-badge-icon"><Icon name="lock" size={22} /></span>
      <h1>This project is protected</h1>
      <p className="muted">Enter the password you were given to see its progress.</p>
      <div className="field share-gate-field">
        <div className="field-label"><label htmlFor="share-pass">Password</label></div>
        <input id="share-pass" className="input" type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} />
        {error && <p className="field-error">{error}</p>}
      </div>
      <button type="submit" className="btn btn-primary share-gate-btn" disabled={busy}>
        {busy ? 'Checking…' : 'View project'}
      </button>
    </form>
  );
}

// Frame for every public state.
function Shell({ children }) {
  return (
    <main className="share-shell">
      {children}
    </main>
  );
}

function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? '?').toUpperCase() + (words[1]?.[0] ?? '').toUpperCase();
}
