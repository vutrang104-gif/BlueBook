import { IsString, Matches, MaxLength } from 'class-validator';

export class SaveVoucherDto {
  @IsString() @MaxLength(80) @Matches(/^\s*[A-Za-z0-9_-]+\s*$/, { message: 'Mã voucher chỉ được chứa chữ cái không dấu, số, dấu gạch ngang và gạch dưới' }) code!: string;
}
