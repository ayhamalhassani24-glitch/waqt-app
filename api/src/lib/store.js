// Saves one JSON file per student.
// On Azure it uses Blob Storage (set STORAGE_CONNECTION_STRING).
// Without it (local testing) it keeps files in ./.data
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const CONTAINER = process.env.STORAGE_CONTAINER || 'waqt-users';
const conn = process.env.STORAGE_CONNECTION_STRING;
let containerClient = null;

async function container() {
  if (!containerClient) {
    const { BlobServiceClient } = require('@azure/storage-blob');
    containerClient = BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER);
    await containerClient.createIfNotExists();
  }
  return containerClient;
}

const keyFor = (userId) => crypto.createHash('sha256').update(String(userId)).digest('hex') + '.json';

const empty = () => ({
  plan: { hpd: 3, days: [0, 1, 2, 3, 6], start: null, tasks: [] },
  chats: [],
  usage: { day: '', count: 0 }
});

async function load(userId) {
  const key = keyFor(userId);
  try {
    if (conn) {
      const c = await container();
      const buf = await c.getBlockBlobClient(key).downloadToBuffer();
      return { ...empty(), ...JSON.parse(buf.toString('utf8')) };
    }
    const file = path.join(__dirname, '..', '..', '.data', key);
    return { ...empty(), ...JSON.parse(await fs.readFile(file, 'utf8')) };
  } catch (e) {
    if (e.statusCode === 404 || e.code === 'ENOENT') return empty();
    throw e;
  }
}

async function save(userId, data) {
  const key = keyFor(userId);
  const body = JSON.stringify(data);
  if (conn) {
    const c = await container();
    await c.getBlockBlobClient(key).upload(body, Buffer.byteLength(body), {
      blobHTTPHeaders: { blobContentType: 'application/json' }
    });
    return;
  }
  const dir = path.join(__dirname, '..', '..', '.data');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, key), body);
}

module.exports = { load, save };
