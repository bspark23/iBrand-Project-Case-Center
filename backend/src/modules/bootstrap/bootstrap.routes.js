// GET /api/bootstrap – everything the app needs, in one request.
// The app loads this once when it starts, then keeps the data in memory and
// sends each change to the matching endpoint. Data sets are small, so one
// request is simpler than many.

import { Router } from 'express';
import { listClients } from '../clients/clients.routes.js';
import { listProjects } from '../projects/projects.routes.js';
import { listTasks } from '../tasks/tasks.routes.js';
import { listTeam } from '../team/team.routes.js';
import { listEquipment } from '../equipment/equipment.routes.js';
import { listMedia } from '../media/media.routes.js';
import { listShares } from '../shares/shares.routes.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    clients: listClients(),
    projects: listProjects(),
    tasks: listTasks(),
    team: listTeam(),
    equipment: listEquipment(),
    media: listMedia(),
    share_links: listShares(),
  });
});

export default router;
