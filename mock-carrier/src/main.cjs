const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { loadConfig } = require('./config.cjs');
const { openDatabase } = require('./database.cjs');
const { createCarrierServer } = require('./server.cjs');

async function main() {
  const config = loadConfig(), db = await openDatabase(config), server = createCarrierServer(db, config);
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.on('error', async () => { console.error('Mock carrier listener failed'); await db.end(); process.exitCode = 1; });
  server.listen(config.port, config.host, () => console.log(`Mock carrier listening on ${config.host}:${server.address().port}`));
  let closing = false;
  const close = () => {
    if (closing) return; closing = true;
    server.close(async () => { await db.end(); });
  };
  process.on('SIGINT', close); process.on('SIGTERM', close);
}
main().catch(() => { console.error('Mock carrier startup failed; check local configuration and database access'); process.exitCode = 1; });
