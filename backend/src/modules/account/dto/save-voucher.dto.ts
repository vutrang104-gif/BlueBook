import { IsString, Matches, MaxLength } from 'class-validator';

export class SaveVoucherDto {
  @IsString() @MaxLength(80) @Matches(/^\s*[A-Za-z0-9_-]+\s*$/) code!: string;
}
