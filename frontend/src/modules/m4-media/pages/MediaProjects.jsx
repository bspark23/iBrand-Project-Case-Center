// /media – the list of projects. Each card shows a few of its files as a preview strip.

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';
import { useProjects } from '../../m1-projects/store.js';
import { useAllMedia } from '../mediaStore.js';
import FileThumb from '../components/FileThumb.jsx';

export default function MediaProjects() {
  const projects = useProjects();
  const files = useAllMedia();

  // Files per project, newest first (the server already sorts them this way).
  const byProject = useMemo(() => {
    const map = new Map();
    files.forEach((f) => map.set(f.project_id, [...(map.get(f.project_id) ?? []), f]));
    return map;
  }, [files]);

  return (
    <div className="page media-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Internal Desk</p>
          <h1>Media</h1>
          <p className="muted">Photos, videos and documents, grouped by project.</p>
        </div>
      </header>

      {projects.length === 0 ? (
        <EmptyState
          icon="image"
          title="No projects yet"
          action={<Link to="/projects/new" className="btn btn-primary"><Icon name="plus" size={16} />Create a project</Link>}
        >
          Files belong to a project. Create one first, then upload its footage and photos.
        </EmptyState>
      ) : (
        <div className="reel-grid">
          {projects.map((project) => {
            const list = byProject.get(project.id) ?? [];
            return (
              <Link key={project.id} to={`/media/${project.id}`} className="reel-card">
                <div className="reel-strip">
                  {list.length === 0 ? (
                    <span className="reel-empty"><Icon name="image" size={22} />No files yet</span>
                  ) : (
                    list.slice(0, 4).map((f) => <FileThumb key={f.id} file={f} />)
                  )}
                </div>
                <div className="reel-body">
                  <ClientAvatar client={project.client} size={34} />
                  <div className="reel-title">
                    <strong>{project.title}</strong>
                    <span className="muted">{list.length} {list.length === 1 ? 'file' : 'files'}</span>
                  </div>
                  <Icon name="arrowRight" size={16} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
