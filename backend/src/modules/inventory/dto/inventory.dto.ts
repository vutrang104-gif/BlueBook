import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class InventoryQueryDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsIn(['in_stock','low','out','attention']) stock?: string;
  @IsOptional() @IsIn(['stock_asc','stock_desc','title_asc']) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}

export class AdjustInventoryDto {
  @IsIn(['restock','manual_adjustment']) operation!: 'restock'|'manual_adjustment';
  @Type(() => Number) @IsInt() delta!: number;
  @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(2) @MaxLength(500) reason!: string;
}

export class ThresholdDto { @Type(() => Number) @IsInt() @Min(0) @Max(100000) threshold!: number }
