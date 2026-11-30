import { useEffect, useState } from 'react';
import Icon from '../../../shared/ui/Icon.jsx';
import ConfirmDialog from '../../../shared/ui/ConfirmDialog.jsx';
import { updateMediaTags, removeMedia, parseTags } from '../mediaStore.js';

// Full-screen viewer for one file.
//   Left and right arrows (or the buttons) move between files.
//   Escape closes the viewer.
//   Tags can be added and removed here; deleting asks first.
export default function Lightbox({ files, index, onIndex, onClose }) {
  const file = files[index];
  const [tagText, setTagText] = useState('');
  const [askDelete, setAskDelete] = useState(false);
  const [error, setError] = useState(null);

  const last = files.length - 1;
  const prev = () => index > 0 && onIndex(index - 1);
  const next = () => index < last && onIndex(index + 1);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // The viewer is shown inside the page, so reset the input when the file changes.
  useEffect(() => { setTagText(''); setError(null); }, [file?.id]);

  if (!file) return null;

  function addTags(e) {
    e.preventDefault();
    const incoming = parseTags(tagText);
    if (incoming.length === 0) return;
    try {
      updateMediaTags(file.id, [...new Set([...file.tags, ...incoming])].slice(0, 10));
      setTagText('');
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function removeTag(tag) {
    updateMediaTags(file.id, file.tags.filter((t) => t !== tag));
  }

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={file.file_name} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <header className="lightbox-bar">
        <span className="lightbox-count">{index + 1} / {files.length}</span>
        <span className="lightbox-name">{file.file_name}</span>
        <div className="lightbox-actions">
          <a className="icon-btn lightbox-btn" href={file.file_url} target="_blank" rel="noreferrer" aria-label="Open original" title="Open original">
            <Icon name="link" size={18} />
          </a>
          <button type="button" className="icon-btn lightbox-btn lightbox-danger" onClick={() => setAskDelete(true)} aria-label="Delete file" title="Delete file">
            <Icon name="trash" size={18} />
          </button>
          <button type="button" className="icon-btn lightbox-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={20} />
          </button>
        </div>
      </header>

      <div className="lightbox-stage">
        <button type="button" className="lightbox-nav" onClick={prev} disabled={index === 0} aria-label="Previous file">
          <Icon name="arrowLeft" size={22} />
        </button>

        <div className="lightbox-media">
          {file.media_type === 'image' && <img src={file.file_url} alt={file.file_name} />}
          {file.media_type === 'video' && <video src={file.file_url} controls preload="metadata" />}
          {file.media_type === 'document' && (
            <iframe src={file.file_url} title={file.file_name} />
          )}
        </div>

        <button type="button" className="lightbox-nav" onClick={next} disabled={index === last} aria-label="Next file">
          <Icon name="arrowRight" size={22} />
        </button>
      </div>

      <footer className="lightbox-tags">
        <div className="lightbox-chips">
          {file.tags.length === 0 && <span className="muted">No tags yet</span>}
          {file.tags.map((tag) => (
            <span key={tag} className="tag-chip tag-chip-removable">
              #{tag}
              <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`}>
                <Icon name="x" size={12} strokeWidth={2.6} />
              </button>
            </span>
          ))}
        </div>
        <form className="lightbox-add" onSubmit={addTags}>
          <input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="Add tags, separated by commas" aria-label="Add tags" />
          <button type="submit" className="btn btn-sm">Add tag</button>
        </form>
        {error && <p className="field-error">{error}</p>}
      </footer>

      <ConfirmDialog
        open={askDelete}
        tone="danger"
        icon="trash"
        title={`Delete ${file.file_name}?`}
        confirmLabel="Delete file"
        onConfirm={() => {
          setAskDelete(false);
          removeMedia(file.id);
          if (files.length <= 1) onClose();
          else if (index === last) onIndex(index - 1);
        }}
        onCancel={() => setAskDelete(false)}
      >
        The file is removed from the server and can't be recovered.
      </ConfirmDialog>
    </div>
  );
}
