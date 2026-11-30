import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './Layout.jsx';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import SharedPage from '../modules/m6-share-links/SharedPage.jsx';
import { modules } from '../modules/index.js';

// The app shell. Each module is listed in src/modules/index.js and gets its own
// route here automatically.
//
// /share/:token is public: it is opened by people outside iBrand, so it sits
// outside the internal layout (no sidebar).
export default function App() {
  return (
    <Routes>
      <Route path="/share/:token" element={<SharedPage />} />

      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        {modules.map((m) => (
          <Route key={m.id} path={`${m.path}/*`} element={<m.Page />} />
        ))}
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
