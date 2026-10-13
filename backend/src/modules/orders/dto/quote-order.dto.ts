import { Type } from 'class-transformer';
import { IsBoolean, ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

export class QuoteOrderLineDto {
  @Type(() => Number) @IsInt() @Min(1) bookId!: number;
  @Type(() => Number) @IsInt() @Min(1) quantity!: number;
}

export class QuoteOrderDto {
  @IsOptional() @IsBoolean() useBluk?: boolean;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => QuoteOrderLineDto) items!: QuoteOrderLineDto[];
  @IsOptional() @IsString() @MaxLength(80) voucherCode?: string;
}
