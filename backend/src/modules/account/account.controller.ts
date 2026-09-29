import { BadRequestException, Body, Controller, Get, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { imageUploadFilter, imageUploadStorage } from '../uploads/upload.config';
import { AccountService } from './account.service';
import { AuthService } from '../auth/auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('account') @UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly account: AccountService,private readonly auth:AuthService) {}
  @Get('profile') profile(@CurrentUser() user: SessionUser) { return this.account.profile(user.id); }
  @Patch('profile') update(@CurrentUser() user: SessionUser, @Body() dto: UpdateProfileDto) { return this.account.updateProfile(user, dto.name); }
  @Post('change-password') changePassword(@CurrentUser() user: SessionUser, @Body() dto: ChangePasswordDto) { return this.auth.changePassword(user,dto.currentPassword,dto.newPassword); }
  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', { storage: imageUploadStorage, fileFilter: imageUploadFilter, limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  uploadAvatar(@CurrentUser() user: SessionUser, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Vui lòng chọn ảnh đại diện');
    return this.account.updateAvatar(user, `/api/uploads/${file.filename}`);
  }
}
