// /equipment – the list of projects. Each card shows how much kit is packed.

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import StatusBadge from '../../m1-projects/components/StatusBadge.jsx';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';
import { useProjects } from '../../m1-projects/store.js';
import { useAllEquipment } from '../equipmentStore.js';

export default function ProjectPicker() {
  const projects = useProjects();
  const equipment = useAllEquipment();

  // Packed and total counts per project, worked out once per change.
  const counts = useMemo(() => {
    const map = new Map();
    equipment.forEach((item) => {
      const c = map.get(item.project_id) ?? { total: 0, packed: 0 };
      c.total += 1;
      if (item.checked) c.packed += 1;
      map.set(item.project_id, c);
    });
    return map;
  }, [equipment]);

  return (
    <div className="page equipment-page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Internal Desk</p>
          <h1>Equipment</h1>
          <p className="muted">Pick a project to open its packing list.</p>
        </div>
      </header>

      {projects.length === 0 ? (
        <EmptyState
          icon="folder"
          title="No projects yet"
          action={<Link to="/projects/new" className="btn btn-primary"><Icon name="plus" size={16} />Create a project</Link>}
        >
          Every packing list belongs to a project. Create one first.
        </EmptyState>
      ) : (
        <div className="picker-grid">
          {projects.map((project) => {
            const c = counts.get(project.id) ?? { total: 0, packed: 0 };
            const percent = c.total ? Math.round((c.packed / c.total) * 100) : 0;
            return (
              <Link key={project.id} to={`/equipment/${project.id}`} className="picker-card">
                <div className="picker-top">
                  <ClientAvatar client={project.client} size={36} />
                  <div className="picker-title">
                    <strong>{project.title}</strong>
                    <span className="muted">{project.client?.name ?? 'No client'}</span>
                  </div>
                </div>
                <div className="picker-meta">
                  <StatusBadge status={project.status} />
                  <span className="muted">{c.total === 0 ? 'No kit listed yet' : `${c.packed} of ${c.total} packed`}</span>
                </div>
                <div className="slip-progress" aria-hidden="true">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <span className="picker-open">Open packing list <Icon name="arrowRight" size={15} /></span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
