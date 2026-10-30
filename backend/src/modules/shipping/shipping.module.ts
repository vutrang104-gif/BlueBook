import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { AdminShippingController, CustomerShippingController, ShippingWebhookController } from './shipping.controllers';
import { HttpShippingProvider, ShippingProvider } from './shipping.provider';
import { ShippingService } from './shipping.service';
import { ShippingWebhookGuard } from './shipping.webhook.guard';

@Module({
  imports: [AuthModule, OrdersModule],
  controllers: [CustomerShippingController, AdminShippingController, ShippingWebhookController],
  providers: [ShippingService, ShippingWebhookGuard, { provide: ShippingProvider, useClass: HttpShippingProvider }],
})
export class ShippingModule {}
