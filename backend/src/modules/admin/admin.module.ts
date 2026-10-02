import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { AccountModule } from '../account/account.module';
import { AddressesModule } from '../addresses/addresses.module';
import { BooksModule } from '../books/books.module';
import { CategoriesModule } from '../categories/categories.module';
import { InventoryModule } from '../inventory/inventory.module';
import { ReportingModule } from '../reporting/reporting.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { RefundsModule } from '../refunds/refunds.module';

@Module({ imports: [AuthModule, AccountModule, AddressesModule, BooksModule, CategoriesModule, InventoryModule, OrdersModule, ReportingModule, RefundsModule], controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}
