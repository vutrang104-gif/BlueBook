import { Module } from '@nestjs/common';
import { AdminAuthorsController, AuthorsController } from './authors.controller';
import { AuthorsService } from './authors.service';
import { AuthModule } from '../auth/auth.module';
import { ReportingModule } from '../reporting/reporting.module';
import { UploadsModule } from '../uploads/uploads.module';

@Module({ imports: [AuthModule,ReportingModule,UploadsModule], controllers: [AuthorsController, AdminAuthorsController], providers: [AuthorsService], exports: [AuthorsService] })
export class AuthorsModule {}
