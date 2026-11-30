// Loads everything the internal app needs, once, when the user first opens it.
// Add a line here whenever a new list is kept in memory.

import { loadClientsAndProjects } from '../modules/m1-projects/store.js';
import { loadTeam } from './teamStore.js';
import { loadTasks } from '../modules/m2-task-board/taskStore.js';
import { loadEquipment } from '../modules/m3-equipment/equipmentStore.js';
import { loadMedia } from '../modules/m4-media/mediaStore.js';
import { loadShareLinks } from '../modules/m6-share-links/shareStore.js';

export function loadAppData() {
  return Promise.all([
    loadClientsAndProjects(),
    loadTeam(),
    loadTasks(),
    loadEquipment(),
    loadMedia(),
    loadShareLinks(),
  ]);
}
