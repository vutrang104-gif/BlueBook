import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { AddressesModule } from '../addresses/addresses.module';
import { InventoryModule } from '../inventory/inventory.module';
import { RecommendationsModule } from '../recommendations/recommendations.module';
import { VipModule } from '../vip/vip.module';
import { PaymentsModule } from '../payments/payments.module';
import { RefundsModule } from '../refunds/refunds.module';

@Module({ imports: [AuthModule, AddressesModule, InventoryModule, RecommendationsModule, VipModule, PaymentsModule, RefundsModule], controllers: [OrdersController], providers: [OrdersService], exports: [OrdersService] })
export class OrdersModule {}
