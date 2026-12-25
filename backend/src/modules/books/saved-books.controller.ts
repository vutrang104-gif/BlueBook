import { ApiCookieAuth } from '@nestjs/swagger';
import { BadRequestException, Controller, Delete, ForbiddenException, Get, HttpCode, Param, ParseIntPipe, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import type { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { BooksService } from './books.service';

@Controller('account/saved-books')
@ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class SavedBooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  list(@CurrentUser() user: SessionUser) {
    return this.books.savedBooks(this.customerId(user));
  }

  @Put(':bookId')
  save(@CurrentUser() user: SessionUser, @Param('bookId', ParseIntPipe) bookId: number) {
    return this.books.saveBook(this.customerId(user), this.validBookId(bookId));
  }

  @Delete(':bookId')
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param('bookId', ParseIntPipe) bookId: number) {
    return this.books.removeSavedBook(this.customerId(user), this.validBookId(bookId));
  }

  private customerId(user: SessionUser) {
    if (user.role !== 'customer') throw new ForbiddenException('Danh sách sách đã lưu dành cho khách hàng');
    return user.id;
  }

  private validBookId(bookId: number) {
    if (bookId < 1 || bookId > 2147483647) throw new BadRequestException('Mã sách không hợp lệ');
    return bookId;
  }
}
