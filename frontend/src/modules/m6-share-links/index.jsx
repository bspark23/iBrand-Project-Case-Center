import ShareLinksPage from './ShareLinksPage.jsx';
import './shares.css';

// Staff page for creating and revoking share links (/share-links).
// The public link pages (/share/:token) live in SharedPage.jsx and are registered in App.jsx.
export default function ShareModule() {
  return <ShareLinksPage />;
}
