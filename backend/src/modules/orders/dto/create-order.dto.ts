import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

class OrderLineDto {
  @Type(() => Number) @IsInt() @Min(1) bookId!: number;
  @Type(() => Number) @IsInt() @Min(1) quantity!: number;
}
export class CreateOrderDto {
  @IsString() @MaxLength(180) customerName!: string;
  @IsString() @MaxLength(30) phone!: string;
  @IsString() @MaxLength(500) address!: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => OrderLineDto) items!: OrderLineDto[];
}
