import { ApiBody, ApiConsumes, ApiCookieAuth } from '@nestjs/swagger';
import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { imageUploadFilter, imageUploadStorage } from '../uploads/upload.config';
import { UploadsService } from '../uploads/uploads.service';
import { AccountService } from './account.service';
import { AuthService } from '../auth/auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { SaveVoucherDto } from './dto/save-voucher.dto';

@Controller('account') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly account: AccountService,private readonly auth:AuthService,private readonly uploads:UploadsService) {}
  @Get('profile') profile(@CurrentUser() user: SessionUser) { return this.account.profile(user.id); }
  @Patch('profile') update(@CurrentUser() user: SessionUser, @Body() dto: UpdateProfileDto) { return this.account.updateProfile(user, dto.name, dto.phone); }
  @Post('change-password') async changePassword(@CurrentUser() user: SessionUser, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) response: Response) {
    const updated=await this.auth.changePassword(user,dto.currentPassword,dto.newPassword);
    response.cookie('bluebook_session',this.auth.createToken(updated),{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:7*24*60*60*1000});
    return {success:true};
  }
  @Get('vouchers') vouchers(@CurrentUser() user:SessionUser){return this.account.savedVouchers(user.id)}
  @Get('vouchers/used') usedVouchers(@CurrentUser() user:SessionUser){return this.account.usedVouchers(user.id)}
  @Post('vouchers') saveVoucher(@CurrentUser() user:SessionUser,@Body() dto:SaveVoucherDto){return this.account.saveVoucher(user.id,dto.code)}
  @Delete('vouchers/:promotionId') removeVoucher(@CurrentUser() user:SessionUser,@Param('promotionId',ParseIntPipe) promotionId:number){return this.account.removeVoucher(user.id,promotionId)}
  @Post('avatar')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { storage: imageUploadStorage, fileFilter: imageUploadFilter, limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  async uploadAvatar(@CurrentUser() user: SessionUser, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Vui lòng chọn ảnh đại diện');
    const saved = await this.uploads.saveFile(file);
    return this.account.updateAvatar(user, saved.url);
  }
}
