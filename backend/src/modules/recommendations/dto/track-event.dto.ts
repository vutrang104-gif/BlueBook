import { IsIn, IsInt, Min } from 'class-validator';

export class TrackEventDto {
  @IsInt() @Min(1) bookId!: number;
  @IsIn(['view', 'add_to_cart']) eventType!: 'view' | 'add_to_cart';
}
