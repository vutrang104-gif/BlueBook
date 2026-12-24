import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SaveBookDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @IsNotEmpty() @MaxLength(255) title!: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsInt({ each: true }) authorIds!: number[];
  @IsString() description!: string;
  @Type(() => Number) @IsNumber() @Min(0) price!: number;
  @IsString() categorySlug!: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) imageUrls?: string[];
  @IsOptional() @IsString() @MaxLength(80) publicationLanguage?: string | null;
  @IsOptional() @IsInt() @Min(1) publicationPages?: number | null;
  @IsOptional() @IsString() @MaxLength(80) publicationFormat?: string | null;
}
