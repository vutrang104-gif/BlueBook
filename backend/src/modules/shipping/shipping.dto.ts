import { IsIn, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SHIPPING_STATUSES, ShippingStatus } from './shipping.domain';

export class ShippingWebhookDto {
  @IsString() @Matches(/\S/) @MaxLength(180) eventId!: string;
  @IsString() @Matches(/\S/) @MaxLength(120) trackingCode!: string;
  @IsIn(SHIPPING_STATUSES) status!: ShippingStatus;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsISO8601({ strict: true, strictSeparator: true }) @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/) occurredAt!: string;
}
