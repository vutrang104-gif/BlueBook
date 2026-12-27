import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsNumber, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

export class SavePromotionDto {
  @IsString() @MaxLength(180) name!: string;
  @IsString() @MaxLength(80) @Matches(/^\s*[A-Za-z0-9_-]+\s*$/, { message: 'Mã khuyến mãi chỉ được chứa chữ cái không dấu, số, dấu gạch ngang và gạch dưới' }) code!: string;
  @IsOptional() @IsString() description?: string;
  @IsIn(['percentage','fixed']) discountType!: 'percentage'|'fixed';
  @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0.01) discountValue!: number;
  @ValidateIf((_object,value)=>value!==undefined&&value!==null) @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0.01) maximumDiscount?: number|null;
  @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) minimumOrderAmount=0;
  @ValidateIf((_object,value)=>value!==undefined&&value!==null) @Type(()=>Number) @IsInt() @Min(1) usageLimitTotal?:number|null;
  @ValidateIf((_object,value)=>value!==undefined&&value!==null) @Type(()=>Number) @IsInt() @Min(1) usageLimitPerUser?:number|null;
  @ValidateIf((_object,value)=>value!==undefined&&value!==null) @IsString() @Matches(/^[A-Za-z0-9_]+$/, { message: 'Mã hạng thành viên chỉ được chứa chữ cái không dấu, số và gạch dưới' }) minimumVipTier?:string|null;
  @IsOptional() @IsArray() @IsIn(['MEMBER','SILVER','GOLD','PLATINUM'],{each:true}) eligibleVipTiers?:string[];
  @IsIn(['order','book','category']) scope!: 'order'|'book'|'category';
  @IsISO8601({strict:true}) startAt!: string;
  @IsISO8601({strict:true}) endAt!: string;
  @IsOptional() @IsBoolean() isActive=false;
  @IsOptional() @IsArray() @Type(()=>Number) @IsInt({each:true}) @Min(1,{each:true}) bookIds:number[]=[];
  @IsOptional() @IsArray() @Type(()=>Number) @IsInt({each:true}) @Min(1,{each:true}) categoryIds:number[]=[];
}
