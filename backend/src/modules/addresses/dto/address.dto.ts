import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const Trim = () => Transform(({ value }) => typeof value === 'string' ? value.trim() : value);
const Phone = () => Matches(/^(?:\+84|0)[0-9]{8,10}$/, { message: 'Số điện thoại phải bắt đầu bằng 0 hoặc +84 và chỉ chứa chữ số' });

export class CreateAddressDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(180) recipientName!: string;
  @Trim() @IsString() @Phone() @MaxLength(30) phone!: string;
  @Trim() @IsString() @MinLength(5) @MaxLength(500) addressLine!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(180) ward?: string;
  @IsOptional() @IsString() @MaxLength(180) district?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(180) province?: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional() @Trim() @IsString() @MinLength(2) @MaxLength(180) recipientName?: string;
  @IsOptional() @Trim() @IsString() @Phone() @MaxLength(30) phone?: string;
  @IsOptional() @Trim() @IsString() @MinLength(5) @MaxLength(500) addressLine?: string;
  @IsOptional() @IsString() @MaxLength(180) ward?: string;
  @IsOptional() @IsString() @MaxLength(180) district?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(180) province?: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}
