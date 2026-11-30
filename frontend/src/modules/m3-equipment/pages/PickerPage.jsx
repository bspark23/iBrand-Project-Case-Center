// /equipment – one card per project, showing how much of its gear is ticked off.
import { Link } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import { useData } from '../../../shared/dataStore.js';
import { useProjects } from '../../m1-projects/store.js';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';
import { statusLabel } from '../../m1-projects/labels.js';

export default function PickerPage() {
  const projects = useProjects();
  const { equipment } = useData();

  if (projects.length === 0) {
    return (
      <div className="page eq-page">
        <Header />
        <EmptyState
          icon="box"
          title="No projects yet"
          action={<Link to="/projects/new" className="btn btn-primary">Create a project</Link>}
        >
          Equipment lists belong to a project. Create one first, then come back here.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page eq-page">
      <Header />
      <section className="eq-picker">
        {projects.map((project) => {
          const items = equipment.filter((item) => item.project_id === project.id);
          const ticked = items.filter((item) => item.checked).length;
          const percent = items.length ? Math.round((ticked / items.length) * 100) : 0;

          return (
            <Link key={project.id} to={`/equipment/${project.id}`} className="eq-pick card">
              <span className="eq-pick-top">
                <ClientAvatar client={project.client} size={30} />
                <span className="eq-pick-client">{project.client?.name ?? 'No client'}</span>
                <span className="eq-pick-status">{statusLabel(project.status)}</span>
              </span>
              <span className="eq-pick-title">{project.title}</span>

              <span className="eq-pick-bar" aria-hidden="true">
                <span style={{ width: `${percent}%` }} />
              </span>
              <span className="eq-pick-foot">
                <span>
                  {items.length === 0 ? 'No items yet' : `${ticked} of ${items.length} ticked`}
                </span>
                <span className="eq-pick-open">
                  Open list <Icon name="arrowRight" size={14} />
                </span>
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

function Header() {
  return (
    <header className="page-header eq-header">
      <div>
        <p className="eyebrow eq-eyebrow">Equipment</p>
        <h1>Packing lists</h1>
        <p className="muted">Pick a project to see or update the gear it needs.</p>
      </div>
    </header>
  );
}
