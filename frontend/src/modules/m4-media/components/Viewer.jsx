// The full-screen viewer for one file.
// Left/right arrows and the ← → keys move between files; Escape closes.
// Tags are added by typing and pressing Enter; each change saves straight away.

import { useEffect, useState } from 'react';
import Icon from '../../../shared/ui/Icon.jsx';
import { notify } from '../../../shared/notify.js';
import { setMediaTags, formatBytes, MAX_TAGS, MAX_TAG_LENGTH, TYPE_LABELS } from '../mediaStore.js';

export default function Viewer({ file, position, total, onClose, onPrev, onNext, onDelete }) {
  const [tagDraft, setTagDraft] = useState('');

  useEffect(() => {
    setTagDraft('');
  }, [file?.id]);

  useEffect(() => {
    if (!file) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && total > 1) onPrev();
      if (event.key === 'ArrowRight' && total > 1) onNext();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [file, total, onClose, onPrev, onNext]);

  if (!file) return null;

  function addTag(event) {
    event.preventDefault();
    const tag = tagDraft.trim().toLowerCase();
    if (!tag) return;
    if (tag.length > MAX_TAG_LENGTH) return notify.error(`Tags can be ${MAX_TAG_LENGTH} characters or less.`);
    if (file.tags.includes(tag)) return setTagDraft('');
    if (file.tags.length >= MAX_TAGS) return notify.error(`Use ${MAX_TAGS} tags or fewer per file.`);
    try {
      setMediaTags(file.id, [...file.tags, tag]);
      setTagDraft('');
    } catch (err) {
      notify.error(err.message);
    }
  }

  function removeTag(tag) {
    try {
      setMediaTags(file.id, file.tags.filter((t) => t !== tag));
    } catch (err) {
      notify.error(err.message);
    }
  }

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={file.original_name} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className="viewer-close" onClick={onClose} aria-label="Close viewer">
        <Icon name="x" size={20} />
      </button>

      {total > 1 && (
        <>
          <button type="button" className="viewer-nav viewer-prev" onClick={onPrev} aria-label="Previous file">
            <Icon name="arrowLeft" size={22} />
          </button>
          <button type="button" className="viewer-nav viewer-next" onClick={onNext} aria-label="Next file">
            <Icon name="arrowRight" size={22} />
          </button>
        </>
      )}

      <div className="viewer-stage">
        {file.media_type === 'image' && <img src={file.file_url} alt={file.original_name} />}
        {file.media_type === 'video' && <video src={file.file_url} controls preload="metadata" />}
        {file.media_type === 'document' && (
          <iframe src={file.file_url} title={file.original_name} className="viewer-doc" />
        )}
      </div>

      <aside className="viewer-panel">
        <p className="viewer-count">{position} of {total} · {TYPE_LABELS[file.media_type].replace(/s$/, '')}</p>
        <h2 className="viewer-name">{file.original_name}</h2>
        <p className="muted viewer-meta">
          {formatBytes(file.size_bytes)} · added {new Date(file.created_at).toLocaleDateString('en-GB')}
        </p>

        <div className="viewer-tags">
          <p className="viewer-label">Tags</p>
          <div className="viewer-tag-list">
            {file.tags.length === 0 && <span className="muted">No tags yet</span>}
            {file.tags.map((tag) => (
              <span key={tag} className="viewer-tag">
                #{tag}
                <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`}>
                  <Icon name="x" size={12} />
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={addTag} className="viewer-tag-form">
            <input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Add a tag, then press Enter"
              maxLength={MAX_TAG_LENGTH}
              aria-label="New tag"
            />
          </form>
        </div>

        <div className="viewer-actions">
          <a className="btn" href={file.file_url} download={file.original_name}>
            <Icon name="arrowRight" size={16} />
            Download
          </a>
          <button type="button" className="btn btn-danger-soft" onClick={() => onDelete(file)}>
            <Icon name="trash" size={16} />
            Delete
          </button>
        </div>
      </aside>
    </div>
  );
}
