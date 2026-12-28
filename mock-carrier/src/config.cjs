function loadConfig(env = process.env) {
  const required = key => { const value = env[key]?.trim(); if (!value) throw new Error(`${key} must be configured`); return value; };
  const schema = env.MOCK_DATABASE_SCHEMA || 'mock_carrier';
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Invalid MOCK_DATABASE_SCHEMA');
  const port = Number(env.PORT || env.MOCK_PORT || 4010), timeout = Number(env.MOCK_WEBHOOK_TIMEOUT_MS || 5000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid MOCK_PORT');
  if (!Number.isInteger(timeout) || timeout < 100 || timeout > 30000) throw new Error('Invalid MOCK_WEBHOOK_TIMEOUT_MS');
  const webhookUrl = required('MOCK_BLUEBOOK_WEBHOOK_URL');
  try { const url = new URL(webhookUrl); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) throw new Error(); }
  catch { throw new Error('Invalid MOCK_BLUEBOOK_WEBHOOK_URL'); }
  return { schema, port, host: env.MOCK_HOST || '0.0.0.0', timeout, webhookUrl,
    databaseUrl: required('MOCK_DATABASE_URL'), apiKey: required('MOCK_API_KEY'), webhookSecret: required('MOCK_BLUEBOOK_WEBHOOK_SECRET') };
}
module.exports = { loadConfig };
