import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class UpdateProfileDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(2, { message: 'Tên phải có ít nhất 2 ký tự' }) @MaxLength(180)
  name!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(30)
  @Matches(/^(?:\+?(?=(?:[ ()-]*\d){7,15}[ ()-]*$)[0-9 ()-]+)?$/, { message: 'Số điện thoại phải có từ 7 đến 15 chữ số' })
  phone?: string;
}
