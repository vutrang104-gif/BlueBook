import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, Matches, Max, MaxLength, Min } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { RewardsService } from './rewards.service';

export class OpenBoxDto {
  @IsInt() @Min(1) @Max(6) selectedBox!: number;
}
export class RewardsHistoryDto {
  @IsOptional() @Matches(/^[1-9][0-9]*$/) @MaxLength(18) before?: string;
}
@Controller('rewards')
@ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class RewardsController {
  constructor(private readonly rewards: RewardsService) {}
  @Get() overview(@CurrentUser() user: SessionUser) { return this.rewards.overview(user.id); }
  @Get('history') history(@CurrentUser() user: SessionUser, @Query() query: RewardsHistoryDto) { return this.rewards.history(user.id, query.before); }
  @Post('check-in') checkin(@CurrentUser() user: SessionUser) { return this.rewards.checkin(user.id); }
  @Post('campaigns/:id/claim') openBox(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number, @Body() dto: OpenBoxDto) {
    return this.rewards.openBox(user.id, id, dto.selectedBox);
  }
}
