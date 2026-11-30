// Client Progress – explains how clients view their projects.
// The actual client view is at /share/:token (handled by SharedPage.jsx).
// This page helps staff understand how the share link system works.

import { Link } from 'react-router-dom';
import Icon from '../../shared/ui/Icon.jsx';
import { useData } from '../../shared/dataStore.js';
import './clientProgress.css';

export default function ClientProgressPage() {
  const { share_links } = useData();
  const activeLinks = share_links.filter((link) => {
    if (link.expires_at && Date.parse(link.expires_at) <= Date.now()) return false;
    return true;
  });

  return (
    <div className="page progress-page">
      <header className="page-header progress-header">
        <div>
          <p className="eyebrow progress-eyebrow">Client Progress</p>
          <h1>How Clients See Their Projects</h1>
          <p className="muted">
            Clients access their project progress through secure share links. No login required.
          </p>
        </div>
      </header>

      <section className="progress-explainer card">
        <div className="progress-icon">
          <Icon name="activity" size={32} />
        </div>
        <div>
          <h2>Share Links Give Clients Read-Only Access</h2>
          <p>
            When you create a share link in <Link to="/share-links">Share Links</Link>, clients can open it
            to see their project's current status, timeline, and progress. They see a beautiful branded page
            with no internal details like tasks or equipment.
          </p>
        </div>
      </section>

      <div className="progress-features">
        <div className="progress-feature">
          <span className="progress-feature-icon">
            <Icon name="lock" size={20} />
          </span>
          <div>
            <h3>Password Protected</h3>
            <p>Optionally add a password to keep the link private. Only people with the password can view it.</p>
          </div>
        </div>

        <div className="progress-feature">
          <span className="progress-feature-icon">
            <Icon name="calendar" size={20} />
          </span>
          <div>
            <h3>Set Expiry Dates</h3>
            <p>Links can expire after 1 day, 7 days, 30 days, or never. Expired links stop working automatically.</p>
          </div>
        </div>

        <div className="progress-feature">
          <span className="progress-feature-icon">
            <Icon name="eye" size={20} />
          </span>
          <div>
            <h3>Client-Friendly View</h3>
            <p>Clients see project status, timeline, and phases in their brand colors. No internal data is shown.</p>
          </div>
        </div>

        <div className="progress-feature">
          <span className="progress-feature-icon">
            <Icon name="link" size={20} />
          </span>
          <div>
            <h3>No Account Needed</h3>
            <p>Clients just open the link. No sign-up, no login, no complexity. It just works.</p>
          </div>
        </div>
      </div>

      <section className="progress-cta card">
        <div>
          <h2>Create Your First Share Link</h2>
          <p>
            {activeLinks.length === 0 ? (
              <>You haven't created any share links yet. Create one to share project progress with a client.</>
            ) : (
              <>You have {activeLinks.length} active share {activeLinks.length === 1 ? 'link' : 'links'}. Create more or manage existing ones.</>
            )}
          </p>
        </div>
        <Link to="/share-links" className="btn btn-primary btn-lg">
          <Icon name="link" size={18} />
          Go to Share Links
        </Link>
      </section>

      <section className="progress-example">
        <h2>What Clients See</h2>
        <p className="muted">Here's what the client progress page looks like when someone opens a share link:</p>
        <div className="progress-preview">
          <div className="progress-preview-header">
            <div className="progress-preview-client">
              <span className="progress-preview-avatar">AC</span>
              <span>Acme Corporation</span>
            </div>
            <div className="progress-preview-title">Brand Refresh Campaign</div>
          </div>
          <div className="progress-preview-body">
            <div className="progress-preview-steps">
              <div className="progress-preview-step is-done">
                <span>✓</span>
                <span>Planning</span>
              </div>
              <div className="progress-preview-step is-current">
                <span>2</span>
                <span>Active</span>
              </div>
              <div className="progress-preview-step">
                <span>3</span>
                <span>Delivered</span>
              </div>
            </div>
            <div className="progress-preview-status">Currently in progress</div>
          </div>
        </div>
      </section>
    </div>
  );
}

