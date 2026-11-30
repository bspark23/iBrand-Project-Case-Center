// /media/:projectId – the gallery for one project.
//
// How it works:
//   - Drop files on the big box (or click it). Each file uploads one after another.
//   - A list shows each upload: waiting, uploading, saved, or the reason it failed.
//   - Filter by type (photos, videos, documents) and by tag. Tags are added in the viewer.
//   - Click any tile to open the viewer, where you can read, tag, download or delete the file.

import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import ConfirmDialog from '../../../shared/ui/ConfirmDialog.jsx';
import { useProject } from '../../m1-projects/store.js';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';
import {
  useMedia,
  uploadMedia,
  deleteMedia,
  tagCounts,
  formatBytes,
  checkFile,
  ACCEPTED_TYPES,
  TYPE_LABELS,
} from '../mediaStore.js';
import Viewer from '../components/Viewer.jsx';

const TYPE_FILTERS = [
  { value: 'all', label: 'Everything' },
  { value: 'image', label: 'Photos' },
  { value: 'video', label: 'Videos' },
  { value: 'document', label: 'Documents' },
];

export default function GalleryPage() {
  const { projectId } = useParams();
  const project = useProject(projectId);
  const files = useMedia(projectId);

  const [type, setType] = useState('all');
  const [tag, setTag] = useState('');
  const [openId, setOpenId] = useState(null);
  const [askDelete, setAskDelete] = useState(null);
  const [queue, setQueue] = useState([]); // uploads in this session
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const counts = useMemo(
    () => ({
      image: files.filter((f) => f.media_type === 'image').length,
      video: files.filter((f) => f.media_type === 'video').length,
      document: files.filter((f) => f.media_type === 'document').length,
    }),
    [files]
  );
  const tags = useMemo(() => tagCounts(files), [files]);
  const shown = files.filter((f) => (type === 'all' || f.media_type === type) && (!tag || f.tags.includes(tag)));
  const openIndex = shown.findIndex((f) => f.id === openId);
  const totalBytes = files.reduce((sum, f) => sum + f.size_bytes, 0);

  if (!project) {
    return (
      <div className="page media-page">
        <BackLink />
        <EmptyState icon="alert" title="Project not found" action={<Link to="/media" className="btn btn-primary">Back to media</Link>}>
          It may have been deleted.
        </EmptyState>
      </div>
    );
  }

  // Uploads run one at a time, so the server isn't hit with many large files at once.
  async function handleFiles(fileList) {
    const chosen = Array.from(fileList ?? []);
    if (chosen.length === 0) return;

    const batch = chosen.map((file, i) => ({ key: `${Date.now()}-${i}`, name: file.name, size: file.size, status: 'waiting', message: '' }));
    setQueue((q) => [...batch, ...q].slice(0, 12));

    for (let i = 0; i < chosen.length; i++) {
      const file = chosen[i];
      const key = batch[i].key;
      const update = (patch) => setQueue((q) => q.map((item) => (item.key === key ? { ...item, ...patch } : item)));

      const problem = checkFile(file);
      if (problem) {
        update({ status: 'error', message: problem });
        continue;
      }

      update({ status: 'uploading' });
      try {
        await uploadMedia(projectId, file);
        update({ status: 'done' });
      } catch (err) {
        update({ status: 'error', message: err.message || 'Upload failed.' });
      }
    }
  }

  function onDrop(event) {
    event.preventDefault();
    handleFiles(event.dataTransfer.files);
  }

  function confirmDelete() {
    const target = askDelete;
    setAskDelete(null);
    setOpenId(null);
    try {
      deleteMedia(target.id);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page media-page">
      <BackLink />

      <header className="media-hero card">
        <div className="media-hero-main">
          <p className="media-hero-client">
            <ClientAvatar client={project.client} size={26} />
            {project.client?.name ?? 'No client'}
          </p>
          <h1>{project.title}</h1>
        </div>
        <div className="media-hero-stats">
          <div><strong>{counts.image}</strong><span>photos</span></div>
          <div><strong>{counts.video}</strong><span>videos</span></div>
          <div><strong>{counts.document}</strong><span>documents</span></div>
          <div><strong>{formatBytes(totalBytes)}</strong><span>stored</span></div>
        </div>
      </header>

      <label
        className="media-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_TYPES.join(',')}
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <span className="media-drop-icon">
          <Icon name="image" size={26} />
        </span>
        <span className="media-drop-text">
          <strong>Drop photos, videos or PDFs here</strong>
          <span>or click to choose files · up to 8 MB each</span>
        </span>
      </label>

      {queue.length > 0 && (
        <ul className="media-queue card" aria-label="Uploads">
          {queue.map((item) => (
            <li key={item.key} className={`media-queue-row is-${item.status}`}>
              <span className="media-queue-state" aria-hidden="true">
                {item.status === 'done' && <Icon name="check" size={14} strokeWidth={3} />}
                {item.status === 'error' && <Icon name="x" size={14} strokeWidth={3} />}
                {item.status === 'uploading' && <span className="media-spinner" />}
              </span>
              <span className="media-queue-name">{item.name}</span>
              <span className="media-queue-msg">
                {item.status === 'waiting' && 'Waiting…'}
                {item.status === 'uploading' && 'Uploading…'}
                {item.status === 'done' && formatBytes(item.size)}
                {item.status === 'error' && item.message}
              </span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <>
          <div className="media-filters">
            <div className="media-chips" role="tablist" aria-label="File type">
              {TYPE_FILTERS.map((f) => {
                const count = f.value === 'all' ? files.length : counts[f.value];
                return (
                  <button
                    key={f.value}
                    type="button"
                    role="tab"
                    aria-selected={type === f.value}
                    className={`media-chip ${type === f.value ? 'is-active' : ''}`}
                    onClick={() => setType(f.value)}
                  >
                    {f.label}<span>{count}</span>
                  </button>
                );
              })}
            </div>
            {tags.length > 0 && (
              <div className="media-chips media-tags" aria-label="Filter by tag">
                <button type="button" className={`media-tag ${tag === '' ? 'is-active' : ''}`} onClick={() => setTag('')}>
                  All tags
                </button>
                {tags.map(([name, count]) => (
                  <button
                    key={name}
                    type="button"
                    className={`media-tag ${tag === name ? 'is-active' : ''}`}
                    onClick={() => setTag(tag === name ? '' : name)}
                  >
                    #{name} <span>{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {shown.length === 0 ? (
            <EmptyState icon="search" title="Nothing matches">
              Try another type or tag.
            </EmptyState>
          ) : (
            <section className="media-grid" aria-label="Files">
              {shown.map((file) => (
                <button key={file.id} type="button" className="media-tile card" onClick={() => setOpenId(file.id)}>
                  <span className="media-tile-thumb">
                    <Thumb file={file} />
                    <span className={`media-kind media-kind-${file.media_type}`}>{TYPE_LABELS[file.media_type].replace(/s$/, '')}</span>
                  </span>
                  <span className="media-tile-name">{file.original_name}</span>
                  <span className="media-tile-meta">
                    {formatBytes(file.size_bytes)}
                    {file.tags.length > 0 && <> · #{file.tags[0]}{file.tags.length > 1 ? ` +${file.tags.length - 1}` : ''}</>}
                  </span>
                </button>
              ))}
            </section>
          )}
        </>
      )}

      {files.length === 0 && queue.length === 0 && (
        <EmptyState icon="image" title="No files yet">
          Drop the first photos or videos above. They will show up here.
        </EmptyState>
      )}

      <Viewer
        file={openIndex >= 0 ? shown[openIndex] : null}
        position={openIndex + 1}
        total={shown.length}
        onClose={() => setOpenId(null)}
        onPrev={() => setOpenId(shown[(openIndex - 1 + shown.length) % shown.length].id)}
        onNext={() => setOpenId(shown[(openIndex + 1) % shown.length].id)}
        onDelete={(file) => setAskDelete(file)}
      />

      <ConfirmDialog
        open={Boolean(askDelete)}
        tone="danger"
        icon="trash"
        title={`Delete "${askDelete?.original_name}"?`}
        confirmLabel="Delete file"
        onConfirm={confirmDelete}
        onCancel={() => setAskDelete(null)}
      >
        The file is removed for good. This can't be undone.
      </ConfirmDialog>
    </div>
  );
}

function Thumb({ file }) {
  if (file.media_type === 'image') return <img src={file.file_url} alt="" loading="lazy" />;
  if (file.media_type === 'video') {
    return (
      <span className="media-video">
        <video src={`${file.file_url}#t=0.1`} muted preload="metadata" />
        <span className="media-play"><Icon name="play" size={18} /></span>
      </span>
    );
  }
  return (
    <span className="media-doc">
      <Icon name="file" size={28} />
      <span>PDF</span>
    </span>
  );
}

function BackLink() {
  return (
    <Link to="/media" className="back-link">
      <Icon name="arrowLeft" size={16} />
      All projects
    </Link>
  );
}
