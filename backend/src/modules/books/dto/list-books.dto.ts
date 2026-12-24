import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
export class ListBooksDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(9_999_999_999) belowPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(9_999_999_999) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(9_999_999_999) maxPrice?: number;
  @IsOptional() @IsIn(['newest', 'bestselling', 'price_asc', 'price_desc'])
  sort?: 'newest' | 'bestselling' | 'price_asc' | 'price_desc';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 24;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
}
