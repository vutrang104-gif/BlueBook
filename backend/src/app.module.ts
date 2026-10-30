import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { join } from 'path';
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
import { VipModule } from './modules/vip/vip.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { RewardsModule } from './modules/rewards/rewards.module';
import { ShippingModule } from './modules/shipping/shipping.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: [join(__dirname, '..', '.env'), join(__dirname, '..', '..', '.env')] }), DatabaseModule, CampaignsModule, NotificationsModule, AuthModule, ReportingModule, AuthorsModule, BooksModule, CategoriesModule, InventoryModule, AddressesModule, AccountModule, VipModule, OrdersModule, AdminModule, PromotionsModule, UploadsModule, RecommendationsModule, ReviewsModule, PaymentsModule, RefundsModule, RewardsModule, ShippingModule],
  controllers: [HealthController],
})
export class AppModule {}
