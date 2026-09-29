import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString() @MinLength(1) currentPassword!: string;
  @IsString() @MinLength(6, { message: 'Mật khẩu mới phải có ít nhất 6 ký tự' }) @MaxLength(72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/, { message: 'Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt' })
  newPassword!: string;
}
