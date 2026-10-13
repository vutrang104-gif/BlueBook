import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class ListCreativesDto {
  @IsOptional() @IsIn(['PRODUCT_LAUNCH','MINIGAME']) type?: string;
  @IsOptional() @IsIn(['HOME_CINEMATIC','REWARDS_MINIGAME']) placement?: string;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) bookId?: number;
}
