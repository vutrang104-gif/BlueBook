import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@Controller('orders') @UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@CurrentUser() user: SessionUser) { return this.orders.listForUser(user); }
  @Post() create(@CurrentUser() user: SessionUser, @Body() dto: CreateOrderDto) { return this.orders.create(user, dto); }
  @Get(':id') detail(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.orders.detail(id, user); }
}
