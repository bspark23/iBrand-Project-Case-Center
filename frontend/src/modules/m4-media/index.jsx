import { Route, Routes } from 'react-router-dom';
import PickerPage from './pages/PickerPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import './media.css';

// Media routes (all under /media).
//   /media              pick a project
//   /media/:projectId   the gallery for that project
export default function MediaModule() {
  return (
    <Routes>
      <Route index element={<PickerPage />} />
      <Route path=":projectId" element={<GalleryPage />} />
    </Routes>
  );
}
