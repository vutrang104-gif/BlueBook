import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { UploadsModule } from '../uploads/uploads.module';

@Module({ imports: [AuthModule,UploadsModule], controllers: [AccountController], providers: [AccountService], exports:[AccountService] })
export class AccountModule {}
