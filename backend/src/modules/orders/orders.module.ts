import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { AddressesModule } from '../addresses/addresses.module';
import { InventoryModule } from '../inventory/inventory.module';
import { RecommendationsModule } from '../recommendations/recommendations.module';

@Module({ imports: [AuthModule, AddressesModule, InventoryModule, RecommendationsModule], controllers: [OrdersController], providers: [OrdersService], exports: [OrdersService] })
export class OrdersModule {}
