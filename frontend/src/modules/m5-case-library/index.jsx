// Case Library – the public portfolio of published projects.
// Shows finished work as case studies in a gallery view.

import { Link } from 'react-router-dom';
import Icon from '../../shared/ui/Icon.jsx';
import EmptyState from '../../shared/ui/EmptyState.jsx';
import { useProjects } from '../m1-projects/store.js';
import ClientAvatar from '../m1-projects/components/ClientAvatar.jsx';
import { typeLabel, formatDateRange } from '../m1-projects/labels.js';
import './caseLibrary.css';

export default function CaseLibraryPage() {
  const allProjects = useProjects();
  const cases = allProjects.filter((p) => p.is_published);

  return (
    <div className="page case-page">
      <header className="page-header case-header">
        <div>
          <p className="eyebrow case-eyebrow">Case Library</p>
          <h1>Published Work</h1>
          <p className="muted">Our portfolio of completed projects, ready to show potential clients.</p>
        </div>
        <div className="case-stats">
          <div className="case-stat">
            <strong>{cases.length}</strong>
            <span>Published</span>
          </div>
          <div className="case-stat">
            <strong>{allProjects.length}</strong>
            <span>Total Projects</span>
          </div>
        </div>
      </header>

      {cases.length === 0 ? (
        <EmptyState
          icon="library"
          title="No published cases yet"
          action={
            allProjects.length > 0 ? (
              <Link to="/projects" className="btn btn-primary">
                Go to Projects
              </Link>
            ) : (
              <Link to="/projects/new" className="btn btn-primary">
                Create a Project
              </Link>
            )
          }
        >
          Publish a delivered project to add it to this library. Published projects can be shared as case studies.
        </EmptyState>
      ) : (
        <div className="case-grid">
          {cases.map((project) => {
            const brand = project.client?.brand_colors?.primary ?? '#e30613';
            const brandSecond = project.client?.brand_colors?.secondary ?? '#0d1117';

            return (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="case-card"
                style={{ '--case-brand': brand, '--case-brand-second': brandSecond }}
              >
                <div className="case-card-hero">
                  <span className="case-badge">
                    <Icon name="check" size={14} strokeWidth={3} />
                    Published
                  </span>
                  <ClientAvatar client={project.client} size={48} />
                </div>

                <div className="case-card-body">
                  <p className="case-card-client">{project.client?.name ?? 'No client'}</p>
                  <h2 className="case-card-title">{project.title}</h2>
                  <p className="case-card-meta">
                    {typeLabel(project.type)} · {formatDateRange(project.start_date, project.end_date)}
                  </p>
                </div>

                <div className="case-card-foot">
                  <span className="case-card-date">
                    Published {new Date(project.published_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </span>
                  <span className="case-card-arrow">
                    <Icon name="arrowRight" size={16} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

