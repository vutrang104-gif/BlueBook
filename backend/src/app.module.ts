import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { BooksModule } from './modules/books/books.module';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';
import { OrdersModule } from './modules/orders/orders.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { RecommendationsModule } from './modules/recommendations/recommendations.module';
import { AccountModule } from './modules/account/account.module';
import { AddressesModule } from './modules/addresses/addresses.module';
import { AuthorsModule } from './modules/authors/authors.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { PromotionsModule } from './modules/promotions/promotions.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DatabaseModule, AuthModule, ReportingModule, AuthorsModule, BooksModule, CategoriesModule, InventoryModule, AddressesModule, AccountModule, OrdersModule, AdminModule, PromotionsModule, UploadsModule, RecommendationsModule],
  controllers: [HealthController],
})
export class AppModule {}
