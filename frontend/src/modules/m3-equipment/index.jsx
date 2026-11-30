import { Route, Routes } from 'react-router-dom';
import PickerPage from './pages/PickerPage.jsx';
import ChecklistPage from './pages/ChecklistPage.jsx';
import './equipment.css';

// Equipment routes (all under /equipment).
//   /equipment              pick a project to pack for
//   /equipment/:projectId   the checklist for that project
export default function EquipmentModule() {
  return (
    <Routes>
      <Route index element={<PickerPage />} />
      <Route path=":projectId" element={<ChecklistPage />} />
    </Routes>
  );
}
