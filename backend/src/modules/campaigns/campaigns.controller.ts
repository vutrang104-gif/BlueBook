import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminGuard } from '../auth/auth.guard';
import type { AuthRequest } from '../auth/auth.types';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto, UpdateCampaignDto } from './dto/save-campaign.dto';
import { ListCampaignsDto } from './dto/list-campaigns.dto';
import { ListCreativesDto } from './dto/list-creatives.dto';

@Controller('admin/campaign-creatives')
@ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class AdminCampaignCreativesController {
  constructor(private readonly campaigns:CampaignsService) {}
  @Get() list(@Query() query:ListCreativesDto) { return this.campaigns.creatives(query); }
}

@Controller('admin/campaigns')
@ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard) // AdminGuard extends AuthGuard and authenticates the session.
export class AdminCampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}
  @Get() list(@Query() query: ListCampaignsDto) { return this.campaigns.list(query); }
  @Get(':id') detail(@Param('id',ParseIntPipe) id:number) { return this.campaigns.detail(id); }
  @Post() create(@Req() req:AuthRequest,@Body() dto:CreateCampaignDto) { return this.campaigns.create(req.user.id,dto); }
  @Patch(':id') update(@Param('id',ParseIntPipe) id:number,@Body() dto:UpdateCampaignDto) { return this.campaigns.update(id,dto); }
  @Post(':id/publish') publish(@Param('id',ParseIntPipe) id:number) { return this.campaigns.transition(id,'PUBLISHED'); }
  @Post(':id/cancel') cancel(@Param('id',ParseIntPipe) id:number) { return this.campaigns.transition(id,'CANCELLED'); }
  @Post(':id/end') end(@Param('id',ParseIntPipe) id:number) { return this.campaigns.endEarly(id); }
  @Post(':id/archive') archive(@Param('id',ParseIntPipe) id:number) { return this.campaigns.transition(id,'ARCHIVED'); }
}

@Controller('campaigns')
export class CampaignPlacementsController {
  constructor(private readonly campaigns:CampaignsService) {}
  @Get('placements/:placement') async placement(@Param('placement') placement:string,@Res() response:Response) {
    // Nest's default Express adapter sends an empty body for null; this contract requires JSON null.
    return response.json(await this.campaigns.placement(placement));
  }
}
