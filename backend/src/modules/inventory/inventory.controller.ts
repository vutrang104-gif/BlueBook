import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { AdjustInventoryDto, InventoryQueryDto, ThresholdDto } from './dto/inventory.dto';
import { InventoryService } from './inventory.service';
class HistoryQueryDto{@IsOptional() @Type(()=>Number) @IsInt() @Min(1) page=1;@IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=30}
@Controller('admin/inventory') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class InventoryController{
  constructor(private readonly inventory:InventoryService){}
  @Get() list(@Query() query:InventoryQueryDto){return this.inventory.list(query)}
  @Get(':id/history') history(@Param('id',ParseIntPipe) id:number,@Query() query:HistoryQueryDto){return this.inventory.history(id,query.page,query.limit)}
  @Patch(':id/adjust') adjust(@CurrentUser() user:SessionUser,@Param('id',ParseIntPipe) id:number,@Body() dto:AdjustInventoryDto){return this.inventory.adjust(id,dto.delta,dto.operation,dto.reason,user.id)}
  @Patch(':id/threshold') threshold(@Param('id',ParseIntPipe) id:number,@Body() dto:ThresholdDto){return this.inventory.setThreshold(id,dto.threshold)}
}
