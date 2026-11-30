import Icon from '../../../shared/ui/Icon.jsx';

// A small preview of one file: the picture for images, the first frame for videos,
// and a document icon for PDFs.
// Usage: <FileThumb file={media} />
export default function FileThumb({ file }) {
  if (file.media_type === 'image') {
    return <img className="file-thumb" src={file.thumbnail_url} alt={file.file_name} loading="lazy" />;
  }
  if (file.media_type === 'video') {
    return (
      <span className="file-thumb file-thumb-video">
        <video src={file.file_url} preload="metadata" muted aria-label={file.file_name} />
        <span className="file-badge"><Icon name="film" size={13} /></span>
      </span>
    );
  }
  return (
    <span className="file-thumb file-thumb-doc" title={file.file_name}>
      <Icon name="archive" size={22} />
      <span className="file-doc-name">{file.file_name}</span>
    </span>
  );
}
