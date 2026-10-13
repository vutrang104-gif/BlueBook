import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListCampaignsDto {
  @IsOptional() @IsString() @MaxLength(180) q?: string;
  @IsOptional() @IsIn(['DRAFT','PUBLISHED','CANCELLED','ARCHIVED']) status?: string;
  @IsOptional() @IsIn(['DRAFT','SCHEDULED','ACTIVE','ENDED','CANCELLED','ARCHIVED']) effectiveStatus?: string;
  @IsOptional() @IsIn(['PRODUCT_LAUNCH','MINIGAME']) type?: string;
  @IsOptional() @IsIn(['HOME_CINEMATIC','REWARDS_MINIGAME']) placement?: string;
  @Type(()=>Number) @IsInt() @Min(1) page = 1;
  @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
