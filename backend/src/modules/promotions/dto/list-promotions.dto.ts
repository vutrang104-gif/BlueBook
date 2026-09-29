import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListPromotionsDto {
  @IsOptional() @IsString() q?:string;
  @IsOptional() @IsIn(['order','book','category']) scope?:'order'|'book'|'category';
  @IsOptional() @IsIn(['disabled','scheduled','active','expired']) status?:'disabled'|'scheduled'|'active'|'expired';
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) page=1;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=20;
}
