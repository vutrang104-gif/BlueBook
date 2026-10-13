import { Type } from 'class-transformer';
import { IsBoolean, ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateNested } from 'class-validator';

class OrderLineDto {
  @Type(() => Number) @IsInt() @Min(1) bookId!: number;
  @Type(() => Number) @IsInt() @Min(1) quantity!: number;
}
export class CreateOrderDto {
  @IsUUID('4') idempotencyKey!: string;
  @IsIn(['cod','payos']) paymentMethod: 'cod'|'payos' = 'cod';
  @IsOptional() @IsString() @MaxLength(80) voucherCode?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) addressId?: number;
  @IsOptional() @IsString() @MaxLength(180) recipientName?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) addressLine?: string;
  @IsOptional() @IsString() @MaxLength(180) ward?: string;
  @IsOptional() @IsString() @MaxLength(180) district?: string;
  @IsOptional() @IsString() @MaxLength(180) province?: string;
  @IsOptional() @IsString() @MaxLength(500) shippingNote?: string;
  @IsOptional() @IsString() @MaxLength(180) customerName?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
  @IsOptional() @IsBoolean() useBluk?: boolean;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => OrderLineDto) items!: OrderLineDto[];
}
