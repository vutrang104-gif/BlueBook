import { Module } from '@nestjs/common';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { AuthModule } from '../auth/auth.module';
import { UploadsModule } from '../uploads/uploads.module';
import { SavedBooksController } from './saved-books.controller';
@Module({ imports: [AuthModule,UploadsModule], controllers: [BooksController, SavedBooksController], providers: [BooksService], exports: [BooksService] })
export class BooksModule {}
