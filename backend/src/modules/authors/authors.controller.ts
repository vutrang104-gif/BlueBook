import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { AuthorsService } from './authors.service';
import { CreateAuthorDto, UpdateAuthorDto } from './dto/author.dto';
import { ReportingService } from '../reporting/reporting.service';

class AuthorQueryDto {
  @IsOptional() @IsString() search = '';
  @IsOptional() @IsString() status = '';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
class AuthorAvailabilityDto { @IsBoolean() isActive!: boolean }

@Controller('authors')
export class AuthorsController {
  constructor(private readonly authors: AuthorsService) {}
  @Get() list(@Query() query: AuthorQueryDto) { return this.authors.search(query.search, query.page, query.limit, false); }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) { return this.authors.detail(id, false); }
}

@Controller('admin/authors') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class AdminAuthorsController {
  constructor(private readonly authors: AuthorsService,private readonly reporting:ReportingService) {}
  @Get() async list(@Query() query: AuthorQueryDto) {
    const page=await this.authors.adminList(query.search, query.status, query.page, query.limit);
    const metrics=await this.reporting.authorMetrics(page.items.map(item=>Number(item.id)));
    return {...page,items:page.items.map(item=>({...item,...(metrics.get(Number(item.id))||{units_sold:0,completed_revenue:0})}))};
  }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) { return this.authors.detail(id, true); }
  @Post() create(@Body() body: CreateAuthorDto) { return this.authors.create(body); }
  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateAuthorDto) { return this.authors.update(id, body); }
  @Patch(':id/availability') availability(@Param('id', ParseIntPipe) id: number, @Body() body: AuthorAvailabilityDto) { return this.authors.setActive(id, body.isActive); }
}
