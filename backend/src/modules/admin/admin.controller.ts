import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { OrdersService } from '../orders/orders.service';
import { BooksService } from '../books/books.service';
import { CategoriesService } from '../categories/categories.service';
import { AccountService } from '../account/account.service';
import { AuthService } from '../auth/auth.service';
import { AdminService } from './admin.service';
import { RefundsService } from '../refunds/refunds.service';

class PageQueryDto {
  @IsOptional() @IsString() q?: string; @IsOptional() @IsString() status?: string; @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() stock?: string; @IsOptional() @IsString() sort?: string; @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string; @IsOptional() @IsString() role?: string; @IsOptional() @IsString() provider?: string; @IsOptional() @IsIn(['MEMBER','SILVER','GOLD','PLATINUM']) vipTier?:string;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) page=1; @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=20;
}
class UpdateUserDto { @IsOptional() @IsIn(['active','disabled']) status?: 'active'|'disabled'; @IsOptional() @IsString() @MaxLength(180) name?: string; @IsOptional() @IsString() @MaxLength(500) avatarUrl?:string }
class UpdateOrderDto { @IsIn(['approved','rejected','completed','cancelled']) status!: 'approved'|'rejected'|'completed'|'cancelled'; @IsOptional() @IsString() @MaxLength(500) reason?: string }
class AvailabilityDto { @IsBoolean() isActive!: boolean }
class CategoryNameDto { @IsString() @MinLength(2) @MaxLength(120) name!: string }
class PasswordDto {
  @IsString({ message: 'Mật khẩu không hợp lệ' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @MaxLength(72, { message: 'Mật khẩu tối đa 72 ký tự' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/, {
    message: 'Mật khẩu phải có chữ hoa, chữ thường, số, ký tự đặc biệt và không chứa khoảng trắng',
  })
  password!: string;
}
class ReviewCancellationDto { @IsBoolean() approve!:boolean; @IsOptional() @IsString() @MaxLength(500) note?:string }
class ReviewWithdrawalDto { @IsIn(['completed','rejected']) status!:'completed'|'rejected'; @IsOptional() @IsString() @MaxLength(500) note?:string; @IsOptional() @IsString() @MaxLength(180) bankReference?:string }

@Controller('admin') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly orders: OrdersService, private readonly booksService:BooksService,
    private readonly categoriesService:CategoriesService,private readonly accounts:AccountService,private readonly auth:AuthService,private readonly refunds:RefundsService) {}
  @Get('dashboard') dashboard(@Query('days') days?:string) { return this.admin.dashboard(Number(days)); }
  @Get('books') books(@Query() query:PageQueryDto){return this.admin.books(query)}
  @Patch('books/:id/availability') bookAvailability(@Param('id',ParseIntPipe) id:number,@Body() dto:AvailabilityDto){return this.booksService.setActive(id,dto.isActive)}
  @Get('categories') categories(@Query() query:PageQueryDto){return this.admin.categories(query)}
  @Patch('categories/:id') renameCategory(@Param('id',ParseIntPipe) id:number,@Body() dto:CategoryNameDto){return this.categoriesService.rename(id,dto.name)}
  @Patch('categories/:id/availability') categoryAvailability(@Param('id',ParseIntPipe) id:number,@Body() dto:AvailabilityDto){return this.categoriesService.setActive(id,dto.isActive)}
  @Get('users') users(@Query() query:PageQueryDto) { return this.admin.users(query); }
  @Get('users/:id') user(@Param('id',ParseIntPipe) id:number){return this.admin.userDetail(id)}
  @Patch('users/:id') updateUser(@CurrentUser() actor:SessionUser,@Param('id',ParseIntPipe) id:number,@Body() dto:UpdateUserDto){return this.accounts.adminUpdate(id,dto,actor.id)}
  @Patch('users/:id/reset-password') resetPassword(@Param('id',ParseIntPipe) id:number,@Body() dto:PasswordDto){return this.auth.adminResetPassword(id,dto.password)}
  @Get('orders') ordersList(@Query() query:PageQueryDto) { return this.orders.listAll(query); }
  @Get('orders/:id') order(@CurrentUser() actor:SessionUser,@Param('id',ParseIntPipe) id:number){return this.orders.detail(id,actor)}
  @Patch('orders/:id') updateOrder(@CurrentUser() actor:SessionUser,@Param('id',ParseIntPipe) id:number,@Body() dto:UpdateOrderDto){return this.orders.setStatus(id,dto.status,actor.id,dto.reason||'')}
  @Patch('cancellation-requests/:id') reviewCancellation(@CurrentUser() actor:SessionUser,@Param('id',ParseIntPipe)id:number,@Body()dto:ReviewCancellationDto){return this.orders.reviewCancellation(id,dto.approve,actor.id,dto.note||'')}
  @Get('withdrawals') withdrawals(){return this.refunds.adminWithdrawals()}
  @Patch('withdrawals/:id') reviewWithdrawal(@Param('id',ParseIntPipe)id:number,@Body()dto:ReviewWithdrawalDto){return this.refunds.reviewWithdrawal(id,dto.status,dto.note||'',dto.bankReference||'')}
  @Get('revenue') revenue(@Query('from') from?:string,@Query('to') to?:string){return this.admin.revenue(from,to)}
}
