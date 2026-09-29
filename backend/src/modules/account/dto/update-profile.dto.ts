import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString() @MinLength(2, { message: 'Tên phải có ít nhất 2 ký tự' }) @MaxLength(180)
  name!: string;
}
