import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsBoolean, IsInt } from 'class-validator';
import { Type } from 'class-transformer';
import { BooksService } from './books.service';
import { ListBooksDto } from './dto/list-books.dto';
import { SaveBookDto } from './dto/save-book.dto';
import { AdminGuard } from '../auth/auth.guard';
class BookAvailabilityDto { @IsBoolean() isActive!: boolean }
class BookQuotesDto { @IsArray() @ArrayNotEmpty() @ArrayMaxSize(100) @Type(() => Number) @IsInt({ each: true }) ids!: number[] }
@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}
  @Get() list(@Query() query: ListBooksDto) { return this.books.list(query); }
  @Post('quotes') quotes(@Body() body: BookQuotesDto) { return this.books.quotes(body.ids); }
  @Get(':id/related') related(@Param('id', ParseIntPipe) id: number) { return this.books.related(id); }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) { return this.books.detail(id); }
  @Post() @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard) create(@Body() body: SaveBookDto) { return this.books.create(body); }
  @Patch(':id') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard) update(@Param('id', ParseIntPipe) id: number, @Body() body: SaveBookDto) { return this.books.update(id, body); }
  @Patch(':id/availability') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard) availability(@Param('id', ParseIntPipe) id: number, @Body() body: BookAvailabilityDto) { return this.books.setActive(id, body.isActive); }
}
