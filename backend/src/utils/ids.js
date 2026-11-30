import crypto from 'node:crypto';

// Every row has an id that looks like "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e" (a UUID).
// The app can make its own id, so it can show a new item straight away
// before the server has answered.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

export const newId = () => crypto.randomUUID();
