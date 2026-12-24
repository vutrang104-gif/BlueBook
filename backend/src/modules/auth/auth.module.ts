import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard, AdminGuard } from './auth.guard';
import { PasswordResetService } from './password-reset.service';

@Module({ controllers: [AuthController], providers: [AuthService, AuthGuard, AdminGuard, PasswordResetService], exports: [AuthService, AuthGuard, AdminGuard] })
export class AuthModule {}
