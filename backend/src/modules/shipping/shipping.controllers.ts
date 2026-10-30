import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { ShippingService } from './shipping.service';
import { ShippingWebhookDto } from './shipping.dto';
import { ShippingWebhookGuard } from './shipping.webhook.guard';

@Controller('orders') @UseGuards(AuthGuard)
export class CustomerShippingController {
  constructor(private readonly shipping: ShippingService) {}
  @Get(':id/shipping') read(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: SessionUser) {
    return this.shipping.forCustomer(id, user.id);
  }
}

@Controller('admin/orders') @UseGuards(AdminGuard)
export class AdminShippingController {
  constructor(private readonly shipping: ShippingService) {}
  @Post(':id/shipment') create(@Param('id', ParseIntPipe) id: number) { return this.shipping.create(id); }
  @Get(':id/shipment') read(@Param('id', ParseIntPipe) id: number) { return this.shipping.forAdmin(id); }
}

@Controller('integrations/shipping')
export class ShippingWebhookController {
  constructor(private readonly shipping: ShippingService) {}
  @Post('webhook') @UseGuards(ShippingWebhookGuard)
  webhook(@Body() event: ShippingWebhookDto) { return this.shipping.webhook(event); }
}
