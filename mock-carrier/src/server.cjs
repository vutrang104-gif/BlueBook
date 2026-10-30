const { createServer } = require('node:http');
const { ApiError, matchesSecret } = require('./domain.cjs');
const { CarrierService } = require('./carrier.cjs');

async function jsonBody(req) {
  if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) throw new ApiError(415, 'Content-Type must be application/json');
  let text = '', size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw new ApiError(413, 'Request body too large');
    text += chunk;
  }
  try { return JSON.parse(text); } catch { throw new ApiError(400, 'Invalid JSON'); }
}
function createCarrierServer(db, config) {
  const service = new CarrierService(db, config);
  return createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && path === '/health') return send(200, { status: 'ok', service: 'mock-carrier' });
      if (!matchesSecret(req.headers['x-api-key'], config.apiKey)) throw new ApiError(401, 'Invalid API key');
      if (req.method === 'POST' && path === '/shipments') return send(201, await service.create(await jsonBody(req), req.headers['idempotency-key']));
      let route = /^\/shipments\/([A-Za-z0-9-]+)$/.exec(path);
      if (req.method === 'GET' && route) return send(200, await service.read(route[1]));
      route = /^\/shipments\/([A-Za-z0-9-]+)\/status$/.exec(path);
      if (req.method === 'PATCH' && route) return send(200, await service.changeStatus(route[1], await jsonBody(req)));
      route = /^\/shipments\/([A-Za-z0-9-]+)\/events\/([A-Za-z0-9-]+)\/retry$/.exec(path);
      if (req.method === 'POST' && route) return send(200, await service.deliver(route[1], route[2]));
      throw new ApiError(404, 'Route not found');
    } catch (error) {
      // Never log or return DB errors, credentials, callback bodies or request payloads.
      if (!res.headersSent) send(error instanceof ApiError ? error.status : 500, { message: error instanceof ApiError ? error.message : 'Mock carrier operation failed' });
    }
  });
}
module.exports = { createCarrierServer };
