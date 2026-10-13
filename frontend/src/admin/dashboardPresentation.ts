import type { DashboardData } from './types';

export const dashboardDestinations={
  pending:'/admin/orders?status=pending',
  approved:'/admin/orders?status=approved',
  stock:'/admin/inventory?stock=attention',
  customers:'/admin/users?role=customer',
  revenue:'/admin/revenue',
  withdrawals:'/admin/withdrawals?status=pending',
};
export function dashboardWorkItems(data:Pick<DashboardData,'pending_orders'|'low_stock_books'|'pending_withdrawals'>){
  return [
    {count:data.pending_orders,label:'Đơn hàng chờ duyệt',to:dashboardDestinations.pending},
    {count:data.low_stock_books,label:'Đầu sách sắp hết / hết hàng',to:dashboardDestinations.stock},
    {count:data.pending_withdrawals,label:'Yêu cầu rút tiền chờ xử lý',to:dashboardDestinations.withdrawals},
  ].filter(item=>item.count>0);
}
