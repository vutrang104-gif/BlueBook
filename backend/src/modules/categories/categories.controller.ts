import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AdminGuard } from '../auth/auth.guard';
import { CategoriesService } from './categories.service';

class CreateCategoryDto { @IsString() @MinLength(2) @MaxLength(120) name!: string }

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}
  @Get() list() { return this.categories.list(); }
  @Post() @UseGuards(AdminGuard) create(@Body() dto: CreateCategoryDto) { return this.categories.create(dto.name); }
  @Delete(':id') @UseGuards(AdminGuard) remove(@Param('id', ParseIntPipe) id: number) { return this.categories.remove(id); }
}
