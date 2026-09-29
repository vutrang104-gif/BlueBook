import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { CurrentUser } from './current-user.decorator';
import type { SessionUser } from './auth.types';

class GoogleLoginDto { @IsString() @IsNotEmpty() credential!: string }
class LoginDto {
  @IsEmail({}, { message: 'Email không đúng định dạng' }) email!: string;
  @IsString() @IsNotEmpty() password!: string;
}
class RegisterDto {
  @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(2, { message: 'Tên phải có ít nhất 2 ký tự' }) @MaxLength(180) name!: string;
  @IsEmail({}, { message: 'Email không đúng định dạng' }) email!: string;
  @IsString() @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' }) @MaxLength(72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/, { message: 'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt' })
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Get('config') config() { return this.auth.configInfo(); }
  @Post('google') async google(@Body() dto: GoogleLoginDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.auth.loginWithGoogle(dto.credential);
    this.setCookie(response, this.auth.createToken(user));
    return user;
  }
  @Post('register') async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.auth.register(dto.email, dto.name, dto.password);
    this.setCookie(response, this.auth.createToken(user));
    return user;
  }
  @Post('login') async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.auth.login(dto.email, dto.password);
    this.setCookie(response, this.auth.createToken(user));
    return user;
  }
  @Get('me') @UseGuards(AuthGuard) me(@CurrentUser() user: SessionUser) { return user; }
  @Post('logout') logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    response.clearCookie('bluebook_session', { path: '/' });
    return { success: Boolean(request.cookies?.bluebook_session) };
  }
  private setCookie(response: Response, token: string) {
    response.cookie('bluebook_session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
}
