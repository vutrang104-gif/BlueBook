import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';

@Injectable()
export class ShippingWebhookGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const secret = this.config.get<string>('SHIPPING_WEBHOOK_SECRET')?.trim();
    if (!secret) throw new ServiceUnavailableException('Shipping webhook is not configured');
    const supplied: unknown = context.switchToHttp().getRequest().headers['x-shipping-webhook-secret'];
    if (typeof supplied !== 'string' || !timingSafeEqual(createHash('sha256').update(secret).digest(), createHash('sha256').update(supplied).digest())) {
      throw new UnauthorizedException('Invalid shipping webhook secret');
    }
    return true;
  }
}
