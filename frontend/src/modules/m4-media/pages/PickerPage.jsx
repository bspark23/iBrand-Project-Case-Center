// /media – one card per project. The card shows the first photo as its cover.
import { Link } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import { useData } from '../../../shared/dataStore.js';
import { useProjects } from '../../m1-projects/store.js';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';

export default function PickerPage() {
  const projects = useProjects();
  const { media } = useData();

  return (
    <div className="page media-page">
      <header className="page-header media-header">
        <div>
          <p className="eyebrow media-eyebrow">Media</p>
          <h1>Media library</h1>
          <p className="muted">Pick a project to see its photos, videos and documents.</p>
        </div>
      </header>

      {projects.length === 0 ? (
        <EmptyState icon="image" title="No projects yet" action={<Link to="/projects/new" className="btn btn-primary">Create a project</Link>}>
          Files belong to a project. Create one first, then upload here.
        </EmptyState>
      ) : (
        <section className="media-picker">
          {projects.map((project) => {
            const files = media.filter((m) => m.project_id === project.id);
            const cover = files.find((m) => m.media_type === 'image');

            return (
              <Link key={project.id} to={`/media/${project.id}`} className="media-pick card">
                <span className="media-pick-cover">
                  {cover ? (
                    <img src={cover.file_url} alt="" loading="lazy" />
                  ) : (
                    <span className="media-pick-empty">
                      <Icon name="image" size={28} />
                      <span>No photos yet</span>
                    </span>
                  )}
                </span>
                <span className="media-pick-body">
                  <span className="media-pick-client">
                    <ClientAvatar client={project.client} size={22} />
                    {project.client?.name ?? 'No client'}
                  </span>
                  <span className="media-pick-title">{project.title}</span>
                  <span className="media-pick-count">
                    {files.length === 0 ? 'Empty' : `${files.length} ${files.length === 1 ? 'file' : 'files'}`}
                  </span>
                </span>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
