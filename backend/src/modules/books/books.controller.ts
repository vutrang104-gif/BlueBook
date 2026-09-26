import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { BooksService } from './books.service';
import { ListBooksDto } from './dto/list-books.dto';
import { SaveBookDto } from './dto/save-book.dto';
import { AdminGuard } from '../auth/auth.guard';
@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}
  @Get() list(@Query() query: ListBooksDto) { return this.books.list(query); }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) { return this.books.detail(id); }
  @Post() @UseGuards(AdminGuard) create(@Body() body: SaveBookDto) { return this.books.create(body); }
  @Patch(':id') @UseGuards(AdminGuard) update(@Param('id', ParseIntPipe) id: number, @Body() body: SaveBookDto) { return this.books.update(id, body); }
  @Delete(':id') @UseGuards(AdminGuard) remove(@Param('id', ParseIntPipe) id: number) { return this.books.remove(id); }
}
