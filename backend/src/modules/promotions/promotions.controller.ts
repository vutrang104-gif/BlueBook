import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { ListPromotionsDto } from './dto/list-promotions.dto';
import { SavePromotionDto } from './dto/save-promotion.dto';
import { PromotionsService } from './promotions.service';

class PromotionAvailabilityDto { @IsBoolean() isActive!:boolean }

@Controller('promotions')
export class PromotionDiscoveryController {
  constructor(private readonly promotions:PromotionsService) {}
  @Get('discover') discover(){return this.promotions.discover()}
}

@Controller('admin/promotions') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class PromotionsController {
  constructor(private readonly promotions:PromotionsService) {}
  @Get() list(@Query() query:ListPromotionsDto){return this.promotions.list(query)}
  @Get(':id') detail(@Param('id',ParseIntPipe) id:number){return this.promotions.detail(id)}
  @Post() create(@Body() dto:SavePromotionDto){return this.promotions.create(dto)}
  @Patch(':id') update(@Param('id',ParseIntPipe) id:number,@Body() dto:SavePromotionDto){return this.promotions.update(id,dto)}
  @Patch(':id/availability') availability(@Param('id',ParseIntPipe) id:number,@Body() dto:PromotionAvailabilityDto){return this.promotions.setActive(id,dto.isActive)}
}
