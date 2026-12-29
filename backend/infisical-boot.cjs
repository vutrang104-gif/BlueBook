'use strict';

const ALLOWED_KEYS = new Set([
  'PAYOS_CLIENT_ID',
  'PAYOS_API_KEY',
  'PAYOS_CHECKSUM_KEY',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'PASSWORD_RESET_BASE_URL',
  'DATABASE_URL',
]);

async function loadInfisicalSecrets() {
  const identityId = (process.env.INFISICAL_IDENTITY_ID || '').trim();
  const projectId = (process.env.INFISICAL_PROJECT_ID || '').trim();
  if (!identityId || !projectId) {
    return;
  }

  const baseUrl = (process.env.INFISICAL_BASE_URL || 'https://app.infisical.com').replace(/\/+$/, '');
  const environment = (process.env.INFISICAL_ENV || 'prod').trim();
  const secretPath = (process.env.INFISICAL_SECRET_PATH || '/').trim() || '/';

  const metaUrl = `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(identityId)}&format=full`;
  const metaRes = await fetch(metaUrl, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(8000),
  });
  if (!metaRes.ok) {
    throw new Error(`GCP metadata ID token request failed with HTTP ${metaRes.status}`);
  }
  const idToken = (await metaRes.text()).trim();

  const loginBody = new URLSearchParams({ identityId, jwt: idToken }).toString();
  const loginRes = await fetch(`${baseUrl}/api/v1/auth/gcp-auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: loginBody,
    signal: AbortSignal.timeout(10000),
  });
  if (!loginRes.ok) {
    throw new Error(`Infisical GCP auth login failed with HTTP ${loginRes.status}`);
  }
  const loginJson = await loginRes.json();
  if (!loginJson || typeof loginJson.accessToken !== 'string' || !loginJson.accessToken) {
    throw new Error('Infisical login response missing accessToken');
  }

  const secretsUrl = `${baseUrl}/api/v4/secrets?projectId=${encodeURIComponent(projectId)}&environment=${encodeURIComponent(environment)}&secretPath=${encodeURIComponent(secretPath)}`;
  const secretsRes = await fetch(secretsUrl, {
    headers: { Authorization: `Bearer ${loginJson.accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!secretsRes.ok) {
    throw new Error(`Infisical list secrets failed with HTTP ${secretsRes.status}`);
  }
  const secretsJson = await secretsRes.json();
  const items = Array.isArray(secretsJson?.secrets) ? secretsJson.secrets : [];
  const loadedKeys = [];

  for (const item of items) {
    const key = typeof item?.secretKey === 'string' ? item.secretKey.trim() : '';
    const value = typeof item?.secretValue === 'string' ? item.secretValue.trim() : '';
    if (!key || !value || !ALLOWED_KEYS.has(key)) continue;
    process.env[key] = value;
    loadedKeys.push(key);
  }

  console.log(`[infisical-boot] Loaded ${loadedKeys.length} secret key(s) from Infisical (${environment}): ${loadedKeys.join(', ')}`);
}

(async () => {
  try {
    await loadInfisicalSecrets();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[infisical-boot] Warning: failed to load secrets from Infisical (${msg}); continuing startup.`);
  }
  require('./dist/main.js');
})();
