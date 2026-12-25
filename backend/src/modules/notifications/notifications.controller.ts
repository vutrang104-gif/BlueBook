import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
import type { AuthRequest } from '../auth/auth.types';
import { NotificationsService } from './notifications.service';
@Controller()
@ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class NotificationsController {
    constructor(private readonly service: NotificationsService) { }
    @Patch('admin/books/:id/release-schedule')
    @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
    schedule(
    @Param('id', ParseIntPipe)
    id: number, 
    @Body()
    body: {
        releaseStatus?: string;
        releaseAt?: string;
    }) { return this.service.schedule(id, body); }
    private customer(req: AuthRequest) { if (req.user.role !== 'customer')
        throw new ForbiddenException('Thông báo dành cho khách hàng'); return req.user.id; }
    @Get('notifications')
    list(
    @Req()
    req: AuthRequest, 
    @Query('page')
    page?: string, 
    @Query('limit')
    limit?: string, 
    @Query('category')
    category?: string,
    @Query('unread')
    unread?: string) { return this.service.list(this.customer(req), page === undefined ? 1 : Number(page), limit === undefined ? 20 : Number(limit), category, unread === 'true'); }
    @Get('notifications/unread-count')
    count(
    @Req()
    req: AuthRequest) { return this.service.count(this.customer(req)); }
    @Patch('notifications/read-all')
    readAll(
    @Req()
    req: AuthRequest) { return this.service.readAll(this.customer(req)); }
    @Patch('notifications/:id/read')
    read(
    @Req()
    req: AuthRequest, 
    @Param('id')
    id: string) { return this.service.read(this.customer(req), id); }
    @Get('books/:id/release-reminder')
    reminder(
    @Req()
    req: AuthRequest, 
    @Param('id', ParseIntPipe)
    id: number) { return this.service.reminder(this.customer(req), id); }
    @Post('books/:id/release-reminder')
    subscribe(
    @Req()
    req: AuthRequest, 
    @Param('id', ParseIntPipe)
    id: number) { return this.service.reminder(this.customer(req), id, true); }
    @Delete('books/:id/release-reminder')
    unsubscribe(
    @Req()
    req: AuthRequest, 
    @Param('id', ParseIntPipe)
    id: number) { return this.service.reminder(this.customer(req), id, false); }
}
