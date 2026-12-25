import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminGuard, AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { TrackEventDto } from './dto/track-event.dto';
import { RecommendationsService } from './recommendations.service';

@Controller('recommendations')
@ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get('me')
  list(@CurrentUser() user: SessionUser) { return this.recommendations.forUser(user.id); }

  @Post('events')
  track(@CurrentUser() user: SessionUser, @Body() dto: TrackEventDto) {
    return this.recommendations.track(user.id, dto.bookId, dto.eventType);
  }

  @Get('admin/stats')
  @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
  stats() { return this.recommendations.stats(); }
}
