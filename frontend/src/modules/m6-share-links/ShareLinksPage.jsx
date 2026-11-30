// /share-links – create, copy and revoke share links.
//
// How creating a link works (the slide-in panel):
//   1. Choose what to share: the project's progress, or a published case study.
//   2. Choose the project.
//   3. Optionally add a password the viewer must type.
//   4. Choose when it stops working (or never).
//   The new link is then shown with a Copy button.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../shared/ui/Icon.jsx';
import EmptyState from '../../shared/ui/EmptyState.jsx';
import ConfirmDialog from '../../shared/ui/ConfirmDialog.jsx';
import { notify } from '../../shared/notify.js';
import { useProjects } from '../m1-projects/store.js';
import { formatDateTime, statusLabel } from '../m1-projects/labels.js';
import ClientAvatar from '../m1-projects/components/ClientAvatar.jsx';
import {
  useShareLinks,
  createShareLink,
  revokeShareLink,
  linkStatus,
  shareUrl,
  LINK_TYPES,
  EXPIRY_OPTIONS,
  PASSWORD_MIN,
} from './shareStore.js';

export default function ShareLinksPage() {
  const links = useShareLinks();
  const projects = useProjects();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);
  const [askRevoke, setAskRevoke] = useState(null);

  const counts = {
    open: links.filter((l) => linkStatus(l).key === 'open').length,
    locked: links.filter((l) => linkStatus(l).key === 'locked').length,
    expiring: links.filter((l) => ['expiring', 'expired'].includes(linkStatus(l).key)).length,
  };

  function copy(text) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => notify.success('Link copied'))
      .catch(() => notify.error("Couldn't copy. Select the link and copy it by hand."));
  }

  return (
    <div className="page share-page">
      <header className="page-header share-header">
        <div>
          <p className="eyebrow share-eyebrow">Share links</p>
          <h1>Shared links</h1>
          <p className="muted">Give clients a link to see progress, without needing an account.</p>
        </div>
        <button type="button" className="btn share-new" onClick={() => setCreating(true)}>
          <Icon name="plus" size={16} />
          New link
        </button>
      </header>

      <section className="share-summary">
        <div><strong>{links.length}</strong><span>links</span></div>
        <div><strong>{counts.open}</strong><span>open to anyone</span></div>
        <div><strong>{counts.locked}</strong><span>password protected</span></div>
        <div className={counts.expiring ? 'is-warn' : ''}><strong>{counts.expiring}</strong><span>expiring or expired</span></div>
      </section>

      {links.length === 0 ? (
        <EmptyState
          icon="link"
          title="No links yet"
          action={
            projects.length ? (
              <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Create the first link</button>
            ) : (
              <Link to="/projects/new" className="btn btn-primary">Create a project first</Link>
            )
          }
        >
          A link shows a project's progress to whoever has it. You can protect it with a password and set an end date.
        </EmptyState>
      ) : (
        <ul className="share-list">
          {links.map((link) => {
            const project = projects.find((p) => p.id === link.target_id);
            const status = linkStatus(link);
            const url = shareUrl(link.token);

            return (
              <li key={link.id} className={`share-item card is-${status.key}`}>
                <div className="share-item-top">
                  <span className={`share-type share-type-${link.target_type}`}>
                    <Icon name={link.target_type === 'case' ? 'library' : 'activity'} size={16} />
                    {link.target_type === 'case' ? 'Case study' : 'Progress'}
                  </span>
                  <span className={`share-status share-status-${status.key}`}>{status.label}</span>
                  <span className="share-created">Created {formatDateTime(link.created_at)}</span>
                </div>

                <div className="share-item-project">
                  {project ? (
                    <>
                      <ClientAvatar client={project.client} size={34} />
                      <div>
                        <strong>{project.title}</strong>
                        <span>{project.client?.name ?? 'No client'} · {statusLabel(project.status)}</span>
                      </div>
                    </>
                  ) : (
                    <div>
                      <strong>Project removed</strong>
                      <span>This link no longer leads anywhere.</span>
                    </div>
                  )}
                </div>

                <div className="share-url">
                  <Icon name="link" size={15} />
                  <span title={url}>{url}</span>
                  <button type="button" className="share-copy" onClick={() => copy(url)} aria-label="Copy link">
                    <Icon name="copy" size={15} />
                    Copy
                  </button>
                </div>

                <div className="share-item-foot">
                  <span className="share-meta">
                    {link.has_password && <><Icon name="lock" size={13} /> Password</>}
                    {link.expires_at ? ` Expires ${formatDateTime(link.expires_at)}` : ' Never expires'}
                  </span>
                  <button type="button" className="btn btn-sm share-revoke" onClick={() => setAskRevoke(link)}>
                    Revoke
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CreatePanel
        open={creating}
        projects={projects}
        onClose={() => {
          setCreating(false);
          setCreated(null);
        }}
        onCreated={(link) => setCreated(link)}
        created={created}
        onCopy={copy}
      />

      <ConfirmDialog
        open={Boolean(askRevoke)}
        tone="danger"
        icon="alert"
        title="Revoke this link?"
        confirmLabel="Revoke link"
        onConfirm={() => {
          const id = askRevoke.id;
          setAskRevoke(null);
          try {
            revokeShareLink(id);
            notify.success('Link revoked. It no longer works.');
          } catch (err) {
            notify.error(err.message);
          }
        }}
        onCancel={() => setAskRevoke(null)}
      >
        Anyone who has it will see "link not found" from now on. You can make a new one at any time.
      </ConfirmDialog>
    </div>
  );
}

// The slide-in panel for making a new link.
function CreatePanel({ open, projects, created, onClose, onCreated, onCopy }) {
  const [form, setForm] = useState({ target_type: 'project', target_id: '', password: '', usePassword: false, expiry: 'never' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Start fresh each time the panel opens.
  useEffect(() => {
    if (open) {
      setForm({ target_type: 'project', target_id: '', password: '', usePassword: false, expiry: 'never' });
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const eligible = form.target_type === 'case' ? projects.filter((p) => p.is_published) : projects;
  const hasPublished = projects.some((p) => p.is_published);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const link = await createShareLink(
        { ...form, password: form.usePassword ? form.password : '' },
        projects
      );
      onCreated(link);
      notify.success('Link created');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <header className="sheet-head">
          <div>
            <p className="eyebrow share-eyebrow">New share link</p>
            <h2 id="sheet-title">{created ? 'Your link is ready' : 'Who is this link for?'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </header>

        {created ? (
          <div className="sheet-body">
            <div className="share-ready">
              <Icon name="check" size={22} strokeWidth={2.4} />
              <p>Send this link to the client. {created.has_password && 'Tell them the password separately.'}</p>
            </div>
            <div className="share-url share-url-big">
              <Icon name="link" size={16} />
              <span>{shareUrl(created.token)}</span>
              <button type="button" className="share-copy" onClick={() => onCopy(shareUrl(created.token))}>
                <Icon name="copy" size={15} />
                Copy
              </button>
            </div>
            <div className="sheet-actions">
              <a className="btn" href={shareUrl(created.token)} target="_blank" rel="noreferrer">Preview as a client</a>
              <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
            </div>
          </div>
        ) : (
          <form className="sheet-body" onSubmit={submit} noValidate>
            <fieldset className="sheet-step">
              <legend><span>1</span> What to share</legend>
              <div className="share-kinds">
                {LINK_TYPES.map((kind) => {
                  const disabled = kind.value === 'case' && !hasPublished;
                  return (
                    <label key={kind.value} className={`share-kind ${form.target_type === kind.value ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''}`}>
                      <input
                        type="radio"
                        name="target_type"
                        value={kind.value}
                        disabled={disabled}
                        checked={form.target_type === kind.value}
                        onChange={() => setForm((f) => ({ ...f, target_type: kind.value, target_id: '' }))}
                      />
                      <strong>{kind.label}</strong>
                      <span>{disabled ? 'Publish a delivered project first.' : kind.hint}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="sheet-step">
              <legend><span>2</span> Which project</legend>
              <select
                className="input"
                value={form.target_id}
                onChange={(e) => setForm((f) => ({ ...f, target_id: e.target.value }))}
                aria-label="Project"
              >
                <option value="">{eligible.length ? 'Choose a project' : 'No projects to share yet'}</option>
                {eligible.map((p) => (
                  <option key={p.id} value={p.id}>{p.title} ({p.client?.name ?? 'no client'})</option>
                ))}
              </select>
            </fieldset>

            <fieldset className="sheet-step">
              <legend><span>3</span> Protection</legend>
              <label className="share-toggle">
                <input
                  type="checkbox"
                  checked={form.usePassword}
                  onChange={(e) => setForm((f) => ({ ...f, usePassword: e.target.checked }))}
                />
                <span className="share-toggle-track" aria-hidden="true" />
                <span>
                  <strong>Ask for a password</strong>
                  <span className="muted">Only people with the password can open the link.</span>
                </span>
              </label>
              {form.usePassword && (
                <input
                  className="input"
                  type="text"
                  placeholder={`At least ${PASSWORD_MIN} characters`}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  aria-label="Password"
                  autoComplete="off"
                />
              )}
            </fieldset>

            <fieldset className="sheet-step">
              <legend><span>4</span> Stops working</legend>
              <div className="share-expiry" role="radiogroup" aria-label="Expiry">
                {EXPIRY_OPTIONS.map((o) => (
                  <label key={o.value} className={form.expiry === o.value ? 'is-selected' : ''}>
                    <input
                      type="radio"
                      name="expiry"
                      value={o.value}
                      checked={form.expiry === o.value}
                      onChange={() => setForm((f) => ({ ...f, expiry: o.value }))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {error && (
              <div className="alert alert-error" role="alert">
                <Icon name="alert" size={18} />
                <span>{error}</span>
              </div>
            )}

            <div className="sheet-actions">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy || !form.target_id}>
                <Icon name="link" size={16} />
                {busy ? 'Creating…' : 'Create link'}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
