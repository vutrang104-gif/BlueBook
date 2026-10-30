const { createHash, timingSafeEqual } = require('node:crypto');

const transitions = Object.freeze({
  CREATED: ['PICKED_UP'], PICKED_UP: ['IN_TRANSIT'], IN_TRANSIT: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'], DELIVERY_FAILED: ['OUT_FOR_DELIVERY', 'RETURNED'],
  DELIVERED: [], RETURNED: [],
});
class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function text(value, name, max, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new ApiError(400, `Invalid ${name}`);
  return value.trim();
}
function normalizeCreate(body) {
  if (!body || !Number.isSafeInteger(body.orderId) || body.orderId <= 0 || body.orderId > 2147483647 || !Number.isSafeInteger(body.codAmount) || body.codAmount < 0 ||
      !body.destination || typeof body.destination !== 'object' || Array.isArray(body.destination)) throw new ApiError(400, 'Invalid shipment request');
  const d = body.destination;
  return {
    orderId: body.orderId,
    destination: {
      recipientName: text(d.recipientName, 'recipientName', 180, true), phone: text(d.phone, 'phone', 30, true),
      addressLine: text(d.addressLine, 'addressLine', 500, true), ward: text(d.ward, 'ward', 180),
      district: text(d.district, 'district', 180), province: text(d.province, 'province', 180), note: text(d.note, 'note', 500),
    },
    codAmount: body.codAmount,
  };
}
function normalizeStatus(body) {
  if (!body || !Object.hasOwn(transitions, body.status)) throw new ApiError(400, 'Invalid shipping status');
  return { status: body.status, description: text(body.description, 'description', 500) || `Shipment ${body.status}` };
}
function assertTransition(from, to) {
  if (!transitions[from]?.includes(to)) throw new ApiError(400, `Cannot transition shipment from ${from} to ${to}`);
}
function hashRequest(input) { return createHash('sha256').update(JSON.stringify(input)).digest('hex'); }
function matchesSecret(actual, expected) {
  return typeof actual === 'string' && timingSafeEqual(createHash('sha256').update(actual).digest(), createHash('sha256').update(expected).digest());
}
module.exports = { transitions, ApiError, text, normalizeCreate, normalizeStatus, assertTransition, hashRequest, matchesSecret };
