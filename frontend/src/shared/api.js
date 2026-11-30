// One place for all calls to the backend.
// Everything in the app talks to the server through here, so errors are handled the same way everywhere.
//
// Usage:
//   api.get('/api/bootstrap')
//   api.post('/api/clients', { name: 'Acme' })
//   api.get(path, { headers: { 'X-Share-Access': token } })   // extra headers

const NETWORK_MESSAGE = "Can't reach the server. Check that the backend is running.";

async function request(method, path, { body, headers = {} } = {}) {
  const init = { method, headers: { Accept: 'application/json', ...headers } };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, init);
  } catch {
    // fetch() only throws when the request never reached the server.
    throw Object.assign(new Error(NETWORK_MESSAGE), { code: 'NETWORK' });
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error?.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = data?.error?.code;
    throw error;
  }
  return data;
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
  delete: (path, options) => request('DELETE', path, options),
};
