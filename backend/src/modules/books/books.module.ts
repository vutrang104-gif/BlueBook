import { Module } from '@nestjs/common';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { AuthModule } from '../auth/auth.module';
import { UploadsModule } from '../uploads/uploads.module';
@Module({ imports: [AuthModule,UploadsModule], controllers: [BooksController], providers: [BooksService], exports: [BooksService] })
export class BooksModule {}
