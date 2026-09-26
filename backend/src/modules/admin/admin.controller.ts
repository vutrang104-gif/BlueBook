import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { OrdersService } from '../orders/orders.service';
import { AdminService } from './admin.service';

class UpdateUserDto {
  @IsOptional() @IsIn(['active','disabled']) status?: 'active' | 'disabled';
}
class UpdateOrderDto { @IsIn(['approved','rejected','completed']) status!: 'approved' | 'rejected' | 'completed' }

@Controller('admin') @UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly orders: OrdersService) {}
  @Get('dashboard') dashboard() { return this.admin.dashboard(); }
  @Get('users') users() { return this.admin.users(); }
  @Patch('users/:id') updateUser(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) { return this.admin.updateUser(id, dto, user.id); }
  @Get('orders') ordersList(@Query('status') status?: string) { return this.orders.listAll(status); }
  @Patch('orders/:id') updateOrder(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderDto) { return this.orders.setStatus(id, dto.status); }
}
