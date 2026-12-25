import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOperation } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { PayOSWebhookBody } from './payos.provider';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('payos/webhook')
  @ApiOperation({ summary: 'Receive a signed payOS webhook' })
  @ApiBody({ schema: {
    type: 'object',
    required: ['code', 'desc', 'success', 'data', 'signature'],
    properties: {
      code: { type: 'string' }, desc: { type: 'string' }, success: { type: 'boolean' },
      data: { type: 'object', additionalProperties: true }, signature: { type: 'string' },
    },
  } })
  webhook(@Body() body: PayOSWebhookBody) { return this.payments.webhook(body); }

  @Post('orders/:id/retry') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
  retry(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.payments.startPayOS(user, id); }

  @Get('orders/:id/status') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
  status(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.payments.status(user, id); }
}
