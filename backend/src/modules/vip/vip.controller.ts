import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { VipService } from './vip.service';
@Controller('vip') @UseGuards(AuthGuard)
export class VipController { constructor(private readonly vip:VipService){} @Get('me') me(@CurrentUser() user:SessionUser){return this.vip.getForUser(user.id)} }
