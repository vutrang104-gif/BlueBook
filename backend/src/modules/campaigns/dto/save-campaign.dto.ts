import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsObject, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

const offset = /(?:Z|[+-]\d{2}:\d{2})$/;

export class CreateCampaignDto {
  @IsString() @MaxLength(100) @Matches(/^\s*[A-Za-z0-9_-]+\s*$/) code!: string;
  @IsString() @MaxLength(180) @Matches(/\S/) name!: string;
  @IsIn(['PRODUCT_LAUNCH']) type!: 'PRODUCT_LAUNCH';
  @IsIn(['HOME_CINEMATIC']) placement!: 'HOME_CINEMATIC';
  @IsISO8601({strict:true}) @Matches(offset) startAt!: string;
  @IsISO8601({strict:true}) @Matches(offset) endAt!: string;
  @Type(()=>Number) @IsInt() @Min(1) bookId!: number;
  @IsString() @MaxLength(100) @Matches(/\S/) creativeKey!: string;
  @IsBoolean() reminderEnabled!: boolean;
  @IsOptional() @IsObject() displayConfig?: Record<string, unknown>;
}

export class UpdateCampaignDto {
  @ValidateIf((_o,v)=>v!==undefined) @IsString() @MaxLength(100) @Matches(/^\s*[A-Za-z0-9_-]+\s*$/) code?: string;
  @ValidateIf((_o,v)=>v!==undefined) @IsString() @MaxLength(180) @Matches(/\S/) name?: string;
  @ValidateIf((_o,v)=>v!==undefined) @IsIn(['PRODUCT_LAUNCH']) type?: 'PRODUCT_LAUNCH';
  @ValidateIf((_o,v)=>v!==undefined) @IsIn(['HOME_CINEMATIC']) placement?: 'HOME_CINEMATIC';
  @ValidateIf((_o,v)=>v!==undefined) @IsISO8601({strict:true}) @Matches(offset) startAt?: string;
  @ValidateIf((_o,v)=>v!==undefined) @IsISO8601({strict:true}) @Matches(offset) endAt?: string;
  @ValidateIf((_o,v)=>v!==undefined) @Type(()=>Number) @IsInt() @Min(1) bookId?: number;
  @ValidateIf((_o,v)=>v!==undefined) @IsString() @MaxLength(100) @Matches(/\S/) creativeKey?: string;
  @ValidateIf((_o,v)=>v!==undefined) @IsBoolean() reminderEnabled?: boolean;
  @ValidateIf((_o,v)=>v!==undefined) @IsObject() displayConfig?: Record<string, unknown>;
}
