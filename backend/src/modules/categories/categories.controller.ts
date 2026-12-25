import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { CategoriesService } from './categories.service';

class CreateCategoryDto { @IsString() @MinLength(2) @MaxLength(120) name!: string }

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}
  @Get() list() { return this.categories.list(); }
  @Post() @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard) create(@Body() dto: CreateCategoryDto) { return this.categories.create(dto.name); }
}
