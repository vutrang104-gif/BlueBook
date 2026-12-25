import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { QuoteOrderDto } from './dto/quote-order.dto';
import { OrdersService } from './orders.service';

class CancelOrderDto { @IsOptional() @IsString() @MaxLength(500) reason?: string }
class CancellationRequestDto { @IsString() @IsNotEmpty() @MaxLength(500) reason!: string }

@Controller('orders') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@CurrentUser() user: SessionUser) { return this.orders.listForUser(user); }
  @Post('voucher-candidates') candidates(@CurrentUser() user:SessionUser,@Body() dto:QuoteOrderDto){return this.orders.voucherCandidates(user,dto)}
  @Post('quote') quote(@CurrentUser() user: SessionUser, @Body() dto: QuoteOrderDto) { return this.orders.quote(user, dto); }
  @Post() create(@CurrentUser() user: SessionUser, @Body() dto: CreateOrderDto) { return this.orders.create(user, dto); }
  @Get(':id') detail(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.orders.detail(id, user); }
  @Patch(':id/cancel') cancel(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelOrderDto) { return this.orders.cancelOwned(user,id,dto.reason||'Khách hàng yêu cầu hủy'); }
  @Post(':id/cancellation-requests') requestCancel(@CurrentUser() user:SessionUser,@Param('id',ParseIntPipe)id:number,@Body()dto:CancellationRequestDto){return this.orders.requestCancellation(user,id,dto.reason)}
}
