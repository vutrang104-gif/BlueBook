import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isISO8601 } from 'class-validator';

export type CreateShippingRequest = {
  orderId: number;
  destination: { recipientName: string; phone: string; addressLine: string; ward: string; district: string; province: string; note: string };
  codAmount: number;
};
export type CreatedShipment = { externalShipmentId: string; trackingCode: string; status: 'CREATED'; occurredAt: string };

// Replace this token with a carrier adapter; the domain does not depend on HTTP details.
export abstract class ShippingProvider {
  abstract name(): string;
  abstract create(input: CreateShippingRequest): Promise<CreatedShipment>;
}

@Injectable()
export class HttpShippingProvider extends ShippingProvider {
  constructor(private readonly config: ConfigService) { super(); }

  name() {
    const name = this.config.get<string>('SHIPPING_PROVIDER')?.trim();
    if (!name || name.length > 40) throw new ServiceUnavailableException('Shipping provider is not configured');
    return name;
  }

  async create(input: CreateShippingRequest): Promise<CreatedShipment> {
    const base = this.config.get<string>('SHIPPING_API_URL')?.trim();
    const key = this.config.get<string>('SHIPPING_API_KEY')?.trim();
    let url: URL;
    try {
      url = new URL((base || '').replace(/\/$/, '') + '/shipments');
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
    } catch { throw new ServiceUnavailableException('Shipping API URL is not configured correctly'); }
    if (!key) throw new ServiceUnavailableException('Shipping API key is not configured');
    try {
      const response = await fetch(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(Number(process.env.SHIPPING_TIMEOUT_MS || 25000)),
        headers: { 'Content-Type': 'application/json', 'X-API-Key': key, 'Idempotency-Key': `bluebook-order-${input.orderId}` },
        body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error();
      const data = await response.json() as CreatedShipment;
      if (!data || typeof data.externalShipmentId !== 'string' || !data.externalShipmentId.trim() || data.externalShipmentId.length > 180 ||
          typeof data.trackingCode !== 'string' || !data.trackingCode.trim() || data.trackingCode.length > 120 || data.status !== 'CREATED' ||
          typeof data.occurredAt !== 'string' || !isISO8601(data.occurredAt, { strict: true, strictSeparator: true }) ||
          !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(data.occurredAt)) throw new Error();
      return { externalShipmentId: data.externalShipmentId, trackingCode: data.trackingCode, status: 'CREATED', occurredAt: data.occurredAt };
    } catch {
      // Never forward upstream bodies, URLs, headers or fetch errors containing credentials.
      throw new BadGatewayException('Shipping provider request failed or returned an invalid response');
    }
  }
}
