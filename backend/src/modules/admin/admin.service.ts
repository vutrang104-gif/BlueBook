import { Injectable } from '@nestjs/common';
import { AccountService } from '../account/account.service';
import { AddressesService } from '../addresses/addresses.service';
import { BooksService } from '../books/books.service';
import { InventoryService } from '../inventory/inventory.service';
import { OrdersService } from '../orders/orders.service';
import { ReportingService } from '../reporting/reporting.service';

type PageQuery={q?:string;status?:string;category?:string;stock?:string;sort?:string;page?:number;limit?:number;from?:string;to?:string;role?:string;provider?:string;vipTier?:string};

/** Read-only Admin facade; domain mutations stay in their owning services. */
@Injectable()
export class AdminService{
  constructor(
    private readonly reporting:ReportingService,
    private readonly booksService:BooksService,
    private readonly inventoryService:InventoryService,
    private readonly accounts:AccountService,
    private readonly addresses:AddressesService,
    private readonly orders:OrdersService,
  ){}

  dashboard(days=7){return this.reporting.dashboard(days)}
  books(query:PageQuery){return this.booksService.adminList(query)}
  inventory(query:PageQuery){return this.inventoryService.list(query)}
  categories(query:PageQuery){return this.reporting.categoryPage(query)}
  revenue(from?:string,to?:string){return this.reporting.revenue(from,to)}

  async users(query:PageQuery={}){
    const page=await this.accounts.adminList(query);
    const metrics=await this.reporting.customerMetrics(page.items.map(item=>Number(item.id)));
    return {...page,items:page.items.map(item=>({...item,...(metrics.get(Number(item.id))||{order_count:0,completed_orders:0,completed_spend:0})}))};
  }

  async userDetail(id:number){
    const [user,addresses,recentOrders,summary]=await Promise.all([
      this.accounts.adminDetail(id),this.addresses.list(id),this.orders.recentForUser(id),this.reporting.customerSummary(id),
    ]);
    return {...user,...summary,addresses,recent_orders:recentOrders};
  }
}
