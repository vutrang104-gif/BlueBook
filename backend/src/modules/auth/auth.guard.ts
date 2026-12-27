import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { AuthRequest } from './auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = request.cookies?.bluebook_session as string | undefined;
    if (!token) throw new UnauthorizedException('Vui lòng đăng nhập để tiếp tục');
    request.user = await this.auth.userFromToken(token);
    return true;
  }
}

@Injectable()
export class AdminGuard extends AuthGuard {
  async canActivate(context: ExecutionContext) {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthRequest>();
    if (request.user.role !== 'admin') throw new ForbiddenException('Bạn không có quyền quản trị');
    return true;
  }
}
