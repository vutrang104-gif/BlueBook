import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicUploadsController, UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({ imports: [AuthModule], controllers: [UploadsController, PublicUploadsController], providers: [UploadsService], exports: [UploadsService] })
export class UploadsModule {}
