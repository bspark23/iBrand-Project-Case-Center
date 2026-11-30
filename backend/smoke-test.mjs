// Temporary smoke test. Deleted after it runs.
const base = 'http://localhost:4100';
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra); };
const uid = () => crypto.randomUUID();

async function call(method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data, headers: res.headers, text };
}

// ---- Clients ----
const client = await call('POST', '/api/clients', { id: uid(), name: '  Acme   Ltd ', logo_url: '', brand_colors: { primary: '#0B5FFF', secondary: '#111111' } });
check('client created and cleaned', client.status === 201 && client.data.name === 'Acme Ltd', JSON.stringify(client.data));
const clientId = client.data.id;
const dup = await call('POST', '/api/clients', { name: 'acme ltd', brand_colors: { primary: '#000000', secondary: '#000000' } });
check('duplicate client name refused (409)', dup.status === 409);
const badColour = await call('POST', '/api/clients', { name: 'Bad', brand_colors: { primary: 'red', secondary: '#000000' } });
check('bad colour refused (400)', badColour.status === 400);
const renamed = await call('PATCH', `/api/clients/${clientId}`, { name: 'Acme Group', logo_url: '', brand_colors: { primary: '#0B5FFF', secondary: '#111111' } });
check('client renamed', renamed.status === 200 && renamed.data.name === 'Acme Group');

// ---- Team ----
const ada = await call('POST', '/api/team', { display_name: 'Ada Obi', email: 'ADA@ibrand.com', job_title: 'Producer', role: 'intern' });
check('team member created, email lowercased', ada.status === 201 && ada.data.email === 'ada@ibrand.com', JSON.stringify(ada.data));
const adaId = ada.data.id;
const dupEmail = await call('POST', '/api/team', { display_name: 'Other', email: 'ada@ibrand.com', role: 'staff' });
check('duplicate team email refused (409)', dupEmail.status === 409);
const badRole = await call('POST', '/api/team', { display_name: 'X', email: 'x@ibrand.com', role: 'boss' });
check('bad role refused (400)', badRole.status === 400);

// ---- Projects ----
const pBody = { id: uid(), client_id: clientId, title: 'Annual Gala', type: 'event', status: 'active', start_date: '2026-12-01', end_date: '2026-12-02' };
const project = await call('POST', '/api/projects', pBody);
check('project created', project.status === 201 && project.data.is_published === false, JSON.stringify(project.data));
const projectId = project.data.id;
const badDates = await call('POST', '/api/projects', { ...pBody, id: uid(), end_date: '2026-11-01' });
check('end before start refused (400)', badDates.status === 400);
const noClient = await call('POST', '/api/projects', { ...pBody, id: uid(), client_id: uid() });
check('unknown client refused (400)', noClient.status === 400);

const earlyPublish = await call('POST', `/api/projects/${projectId}/publish`);
check('cannot publish an active project (409)', earlyPublish.status === 409);
const notDelivered = await call('PATCH', `/api/projects/${projectId}`, { ...pBody, status: 'delivered' });
check('status change to delivered works', notDelivered.status === 200 && notDelivered.data.status === 'delivered');
const publish = await call('POST', `/api/projects/${projectId}/publish`);
check('publish delivered project', publish.status === 200 && publish.data.is_published === true && publish.data.published_at);
const stuck = await call('PATCH', `/api/projects/${projectId}`, { ...pBody, status: 'active' });
check('published project cannot go back to active (409)', stuck.status === 409);
const again = await call('POST', `/api/projects/${projectId}/publish`);
check('publishing twice refused (409)', again.status === 409);
const unpub = await call('POST', `/api/projects/${projectId}/unpublish`);
check('unpublish clears published_at', unpub.status === 200 && unpub.data.is_published === false && unpub.data.published_at === null);
await call('PATCH', `/api/projects/${projectId}`, { ...pBody, status: 'delivered' });
await call('POST', `/api/projects/${projectId}/publish`);

const clientDelete = await call('DELETE', `/api/clients/${clientId}`);
check('client with projects cannot be deleted (409)', clientDelete.status === 409, clientDelete.text);

// ---- Tasks ----
const t1 = await call('POST', `/api/projects/${projectId}/tasks`, { id: uid(), title: 'Book crew', status: 'todo', assignee_id: adaId, due_date: '2026-11-20' });
const t2 = await call('POST', `/api/projects/${projectId}/tasks`, { id: uid(), title: 'Test lights', status: 'todo', assignee_id: null, due_date: null });
check('tasks created', t1.status === 201 && t2.status === 201 && t2.data.position === 1, JSON.stringify(t2.data));
const badAssignee = await call('POST', `/api/projects/${projectId}/tasks`, { title: 'X', status: 'todo', assignee_id: uid() });
check('unknown assignee refused (400)', badAssignee.status === 400);
const reorder = await call('POST', '/api/tasks/reorder', { changes: [
  { id: t2.data.id, status: 'done', position: 0 },
  { id: t1.data.id, status: 'todo', position: 0 },
] });
check('reorder moves cards together', reorder.status === 200 && reorder.data.updated === 2);
const badReorder = await call('POST', '/api/tasks/reorder', { changes: [{ id: t1.data.id, status: 'nope', position: 0 }] });
check('reorder with bad status refused (400)', badReorder.status === 400);
const patched = await call('PATCH', `/api/tasks/${t1.data.id}`, { title: 'Book the crew', status: 'in_progress', assignee_id: null, due_date: '2026-11-22', position: 0 });
check('task patched and unassigned', patched.status === 200 && patched.data.title === 'Book the crew' && patched.data.assignee_id === null);
await call('PATCH', `/api/tasks/${t1.data.id}`, { title: 'Book the crew', status: 'todo', assignee_id: adaId, due_date: null });

// Removing a person keeps their task but clears the assignee.
const tmp = await call('POST', '/api/team', { display_name: 'Temp Person', email: 'temp@ibrand.com', role: 'staff' });
const tmpTask = await call('POST', `/api/projects/${projectId}/tasks`, { title: 'Temp task', status: 'todo', assignee_id: tmp.data.id });
await call('DELETE', `/api/team/${tmp.data.id}`);
const afterRemove = await call('GET', '/api/bootstrap');
const kept = afterRemove.data.tasks.find((t) => t.id === tmpTask.data.id);
check('removed person keeps task, unassigned', kept && kept.assignee_id === null);

// ---- Equipment ----
const eq = await call('POST', `/api/projects/${projectId}/equipment`, { id: uid(), item_name: 'Sony FX3 camera', quantity: 2, notes: 'Check battery', checked: false });
check('equipment added', eq.status === 201 && eq.data.quantity === 2);
const tick = await call('PATCH', `/api/equipment/${eq.data.id}`, { checked: true });
check('tick-only change works', tick.status === 200 && tick.data.checked === true && tick.data.item_name === 'Sony FX3 camera');
const badQty = await call('POST', `/api/projects/${projectId}/equipment`, { item_name: 'Mic', quantity: 0 });
check('quantity 0 refused (400)', badQty.status === 400);
await call('POST', `/api/projects/${projectId}/equipment`, { item_name: 'Tripod (heavy) \\ test', quantity: 1, notes: 'Bring key' });
const pdf = await fetch(`${base}/api/projects/${projectId}/equipment/export`);
const pdfBytes = Buffer.from(await pdf.arrayBuffer());
check('PDF served with right type', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf');
check('PDF starts and ends correctly', pdfBytes.toString('latin1').startsWith('%PDF-1.4') && pdfBytes.toString('latin1').trimEnd().endsWith('%%EOF'));
const xrefAt = pdfBytes.toString('latin1').match(/startxref\n(\d+)/)?.[1];
check('PDF xref points at "xref"', xrefAt && pdfBytes.toString('latin1', Number(xrefAt), Number(xrefAt) + 4) === 'xref', `at ${xrefAt}`);

// ---- Media ----
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64').toString('base64');
const up = await call('POST', `/api/projects/${projectId}/media`, { id: uid(), original_name: 'still.png', mime_type: 'image/png', data_base64: png, tags: ['Interview', 'interview', 'B-roll'] });
check('image uploaded, tags cleaned', up.status === 201 && up.data.media_type === 'image' && up.data.tags.join() === 'interview,b-roll', JSON.stringify(up.data));
const served = await fetch(base + up.data.file_url);
check('uploaded file can be opened', served.status === 200 && served.headers.get('content-type') === 'image/png');
const exe = await call('POST', `/api/projects/${projectId}/media`, { original_name: 'x.exe', mime_type: 'application/x-msdownload', data_base64: png });
check('unsafe file type refused (400)', exe.status === 400);
const tagged = await call('PATCH', `/api/media/${up.data.id}`, { tags: ['final'] });
check('tags updated', tagged.status === 200 && tagged.data.tags.join() === 'final');
const big = await call('POST', `/api/projects/${projectId}/media`, { original_name: 'big.pdf', mime_type: 'application/pdf', data_base64: Buffer.alloc(9 * 1024 * 1024, 1).toString('base64') });
check('file over 8 MB refused (413)', big.status === 413, `${big.status}`);

// ---- Share links ----
const open = await call('POST', '/api/share-links', { target_type: 'project', target_id: projectId });
check('open share link created', open.status === 201 && open.data.token && open.data.has_password === false);
const shown = await call('GET', `/api/shared/${open.data.token}/project`);
check('project summary has no tasks/equipment/media', shown.status === 200 && !('tasks' in shown.data) && !('equipment' in shown.data) && shown.data.title === 'Annual Gala' && shown.data.client.name === 'Acme Group', shown.text);

const locked = await call('POST', '/api/share-links', { target_type: 'project', target_id: projectId, password: 'secret1', expires_at: new Date(Date.now() + 86400000).toISOString() });
check('locked link created, no password in response', locked.status === 201 && locked.data.has_password === true && !('password_hash' in locked.data));
const token = locked.data.token;
const info = await call('GET', `/api/shared/${token}`);
check('link says a password is needed', info.data.requires_password === true);
const noPw = await call('GET', `/api/shared/${token}/project`);
check('locked project refused without password (401)', noPw.status === 401);
const wrong = await call('POST', `/api/shared/${token}/unlock`, { password: 'nope' });
check('wrong password refused (401)', wrong.status === 401);
const unlock = await call('POST', `/api/shared/${token}/unlock`, { password: 'secret1' });
check('right password gives access token', unlock.status === 200 && unlock.data.access_token);
const withToken = await call('GET', `/api/shared/${token}/project`, undefined, { 'X-Share-Access': unlock.data.access_token });
check('locked project opens with token', withToken.status === 200 && withToken.data.title === 'Annual Gala');
const forged = await call('GET', `/api/shared/${token}/project`, undefined, { 'X-Share-Access': '99999999999999.abc' });
check('forged token refused (401)', forged.status === 401);

const past = await call('POST', '/api/share-links', { target_type: 'project', target_id: projectId, expires_at: '2020-01-01T00:00:00Z' });
check('expiry in the past refused (400)', past.status === 400);
const caseLink = await call('POST', '/api/share-links', { target_type: 'case', target_id: projectId });
check('case link for a published project', caseLink.status === 201);
const draft = await call('POST', `/api/projects`, { ...pBody, id: uid(), title: 'Draft film', status: 'planning' });
const draftCase = await call('POST', '/api/share-links', { target_type: 'case', target_id: draft.data.id });
check('case link refused for unpublished project (409)', draftCase.status === 409);
const shortPw = await call('POST', '/api/share-links', { target_type: 'project', target_id: projectId, password: 'ab' });
check('short password refused (400)', shortPw.status === 400);
const revoke = await call('DELETE', `/api/share-links/${open.data.id}`);
const gone = await call('GET', `/api/shared/${open.data.token}`);
check('revoked link stops working (404)', revoke.status === 204 && gone.status === 404);

// ---- Delete project removes everything inside ----
const boot = (await call('GET', '/api/bootstrap')).data;
const mediaBefore = boot.media.filter((m) => m.project_id === projectId).length;
const del = await call('DELETE', `/api/projects/${projectId}`);
const after = (await call('GET', '/api/bootstrap')).data;
check('project delete removes tasks, equipment, media and links', del.status === 204 && !after.tasks.some((t) => t.project_id === projectId) && !after.equipment.some((e) => e.project_id === projectId) && !after.media.some((m) => m.project_id === projectId) && !after.share_links.some((s) => s.target_id === projectId) && mediaBefore === 1);
const notFound = await call('GET', '/api/nothing-here');
check('unknown route gives standard error', notFound.status === 404 && notFound.data.error.code === 'NOT_FOUND');

console.log(failed ? `${failed} failed` : 'All backend checks passed');
