import { useRef, useState } from 'react';
import Icon from '../../../shared/ui/Icon.jsx';
import { uploadMedia, checkUpload, parseTags, ACCEPT_ATTRIBUTE, MAX_UPLOAD_MB } from '../mediaStore.js';

// The drop area at the top of the gallery.
// Files upload one after another. Each one shows its own status: waiting, uploading, done or failed.
export default function Uploader({ projectId }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [tagText, setTagText] = useState('');
  const [queue, setQueue] = useState([]); // { id, name, state, message }
  const busy = queue.some((q) => q.state === 'uploading' || q.state === 'waiting');

  function update(id, patch) {
    setQueue((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function handleFiles(fileList) {
    const files = [...fileList];
    if (files.length === 0) return;
    const tags = parseTags(tagText);

    const items = files.map((file, i) => {
      const problem = checkUpload(file);
      return {
        id: `${Date.now()}-${i}`,
        file,
        name: file.name,
        state: problem ? 'failed' : 'waiting',
        message: problem ?? '',
      };
    });
    setQueue((current) => [...items.map(({ file, ...rest }) => rest), ...current].slice(0, 12));

    // One at a time, so a slow connection isn't flooded with big files.
    for (const item of items) {
      if (item.state === 'failed') continue;
      update(item.id, { state: 'uploading' });
      try {
        await uploadMedia(projectId, item.file, tags);
        update(item.id, { state: 'done', message: 'Uploaded' });
      } catch (err) {
        update(item.id, { state: 'failed', message: err.message });
      }
    }
  }

  return (
    <section className="uploader">
      <label
        className={`drop-zone ${dragging ? 'is-dragging' : ''} ${busy ? 'is-busy' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          className="visually-hidden"
          onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
        />
        <span className="drop-icon"><Icon name="image" size={24} /></span>
        <span className="drop-text">
          <strong>{dragging ? 'Let go to upload' : 'Drop files here, or click to choose'}</strong>
          <span className="muted">Photos, videos and PDFs up to {MAX_UPLOAD_MB} MB each</span>
        </span>
      </label>

      <div className="uploader-tags">
        <label htmlFor="upload-tags">Tags for new files</label>
        <input
          id="upload-tags"
          className="input"
          placeholder="e.g. stage, wide, day-one (separate with commas)"
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
        />
      </div>

      {queue.length > 0 && (
        <ul className="upload-queue" aria-live="polite">
          {queue.map((item) => (
            <li key={item.id} className={`upload-row upload-${item.state}`}>
              <span className="upload-state" aria-hidden="true">
                {item.state === 'done' && <Icon name="check" size={13} strokeWidth={3} />}
                {item.state === 'failed' && <Icon name="x" size={13} strokeWidth={3} />}
                {(item.state === 'uploading' || item.state === 'waiting') && <span className="spinner" />}
              </span>
              <span className="upload-name">{item.name}</span>
              <span className="upload-message">{item.state === 'waiting' ? 'Waiting' : item.state === 'uploading' ? 'Uploading…' : item.message}</span>
            </li>
          ))}
          <li className="upload-clear"><button type="button" className="link-button" onClick={() => setQueue((q) => q.filter((i) => i.state === 'uploading' || i.state === 'waiting'))}>Clear list</button></li>
        </ul>
      )}
    </section>
  );
}
