import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, AdminGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { AdminReviewPageDto, ReviewPageDto, ReviewVisibilityDto, SaveReviewDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews:ReviewsService) {}
  @Get('books/:bookId') list(@Param('bookId',ParseIntPipe) bookId:number,@Query() query:ReviewPageDto){return this.reviews.listBook(bookId,query.page,query.limit)}
  @Get('books/:bookId/me') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard) state(@Param('bookId',ParseIntPipe) bookId:number,@CurrentUser() user:SessionUser){return this.reviews.state(bookId,user)}
  @Post('books/:bookId') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard) create(@Param('bookId',ParseIntPipe) bookId:number,@Body() dto:SaveReviewDto,@CurrentUser() user:SessionUser){return this.reviews.create(bookId,dto,user)}
  @Patch(':id') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard) update(@Param('id',ParseIntPipe) id:number,@Body() dto:SaveReviewDto,@CurrentUser() user:SessionUser){return this.reviews.update(id,dto,user)}
  @Delete(':id') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard) remove(@Param('id',ParseIntPipe) id:number,@CurrentUser() user:SessionUser){return this.reviews.remove(id,user)}
}

@Controller('admin/reviews') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class AdminReviewsController {
  constructor(private readonly reviews:ReviewsService) {}
  @Get() list(@Query() query:AdminReviewPageDto){return this.reviews.adminList(query.page,query.limit,query)}
  @Patch(':id/visibility') visibility(@Param('id',ParseIntPipe) id:number,@Body() dto:ReviewVisibilityDto){return this.reviews.adminSetVisibility(id,dto.isHidden)}
  @Delete(':id') remove(@Param('id',ParseIntPipe) id:number){return this.reviews.adminRemove(id)}
}
