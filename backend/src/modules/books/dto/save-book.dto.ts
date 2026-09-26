import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SaveBookDto {
  @IsString() @MaxLength(255) title!: string;
  @IsString() @MaxLength(180) author!: string;
  @IsString() description!: string;
  @Type(() => Number) @IsNumber() @Min(0) price!: number;
  @Type(() => Number) @IsInt() @Min(0) stock!: number;
  @IsString() categorySlug!: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) imageUrls?: string[];
}
