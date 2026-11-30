// /media/:projectId – one project's files.
//
// What the user can do:
//   - Drop files onto the upload area (or click it to choose files).
//   - Filter by type (photos, videos, documents), by tag, or by file name.
//   - Click a file to open it full screen. Use the arrow keys to move between files.
//   - Add or remove tags, and delete files, from the full-screen view.

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import { useProject } from '../../m1-projects/store.js';
import { useProjectMedia } from '../mediaStore.js';
import Uploader from '../components/Uploader.jsx';
import FileThumb from '../components/FileThumb.jsx';
import Lightbox from '../components/Lightbox.jsx';

const TYPE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'image', label: 'Photos' },
  { value: 'video', label: 'Videos' },
  { value: 'document', label: 'Documents' },
];

export default function MediaGallery() {
  const { projectId } = useParams();
  const project = useProject(projectId);
  const files = useProjectMedia(projectId);

  const [type, setType] = useState('all');
  const [tag, setTag] = useState('');
  const [query, setQuery] = useState('');
  const [openIndex, setOpenIndex] = useState(null);

  // Every tag used in this project, with how many files have it.
  const tagCounts = useMemo(() => {
    const counts = new Map();
    files.forEach((f) => f.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [files]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) =>
      (type === 'all' || f.media_type === type) &&
      (!tag || f.tags.includes(tag)) &&
      (!q || f.file_name.toLowerCase().includes(q))
    );
  }, [files, type, tag, query]);

  const counts = {
    image: files.filter((f) => f.media_type === 'image').length,
    video: files.filter((f) => f.media_type === 'video').length,
    document: files.filter((f) => f.media_type === 'document').length,
  };

  if (!project) {
    return (
      <div className="page">
        <Link to="/media" className="back-link"><Icon name="arrowLeft" size={16} />All projects</Link>
        <EmptyState icon="alert" title="Project not found" action={<Link to="/media" className="btn btn-primary">Back to media</Link>}>
          This project may have been deleted.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page media-page">
      <Link to="/media" className="back-link"><Icon name="arrowLeft" size={16} />All projects</Link>

      <header className="gallery-head">
        <div>
          <p className="eyebrow">Media · {project.client?.name ?? 'No client'}</p>
          <h1>{project.title}</h1>
          <p className="muted">
            {files.length} {files.length === 1 ? 'file' : 'files'} · {counts.image} photos · {counts.video} videos · {counts.document} documents
          </p>
        </div>
      </header>

      <Uploader projectId={projectId} />

      <section className="gallery-tools">
        <div className="segmented-pill" role="tablist" aria-label="File type">
          {TYPE_FILTERS.map((t) => (
            <button key={t.value} type="button" role="tab" aria-selected={type === t.value} className={type === t.value ? 'is-active' : ''} onClick={() => setType(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
        <label className="gallery-search">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Find by file name" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find by file name" />
        </label>
      </section>

      {tagCounts.length > 0 && (
        <div className="tag-cloud" aria-label="Filter by tag">
          <button type="button" className={`tag-chip ${!tag ? 'is-active' : ''}`} onClick={() => setTag('')}>All tags</button>
          {tagCounts.map(([name, n]) => (
            <button key={name} type="button" className={`tag-chip ${tag === name ? 'is-active' : ''}`} onClick={() => setTag(tag === name ? '' : name)}>
              #{name} <span>{n}</span>
            </button>
          ))}
        </div>
      )}

      {files.length === 0 ? (
        <EmptyState icon="image" title="No files yet">
          Drop photos, videos or PDFs into the box above to start this project's gallery.
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="gallery-empty">Nothing matches these filters. <button type="button" className="link-button" onClick={() => { setType('all'); setTag(''); setQuery(''); }}>Clear filters</button></p>
      ) : (
        <ul className="contact-sheet">
          {visible.map((file) => {
            const index = visible.indexOf(file);
            return (
              <li key={file.id}>
                <button type="button" className="sheet-frame" onClick={() => setOpenIndex(index)} aria-label={`Open ${file.file_name}`}>
                  <FileThumb file={file} />
                  <span className="sheet-caption">
                    <span>{file.file_name}</span>
                    {file.tags.length > 0 && <span className="sheet-tags">#{file.tags.slice(0, 2).join(' #')}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {openIndex !== null && visible[openIndex] && (
        <Lightbox
          files={visible}
          index={openIndex}
          onIndex={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </div>
  );
}
