import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

class CancelOrderDto { @IsOptional() @IsString() @MaxLength(500) reason?: string }

@Controller('orders') @UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@CurrentUser() user: SessionUser) { return this.orders.listForUser(user); }
  @Post() create(@CurrentUser() user: SessionUser, @Body() dto: CreateOrderDto) { return this.orders.create(user, dto); }
  @Get(':id') detail(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.orders.detail(id, user); }
  @Patch(':id/cancel') cancel(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelOrderDto) { return this.orders.cancelOwned(user,id,dto.reason||'Khách hàng yêu cầu hủy'); }
}
