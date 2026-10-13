import { Navigate,Route,Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { BooksPage } from './pages/BooksPage';
import { AuthorsPage } from './pages/AuthorsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { OrdersPage } from './pages/OrdersPage';
import { RevenuePage } from './pages/RevenuePage';
import { UsersPage } from './pages/UsersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { UserDetailPage } from './pages/UserDetailPage';
import { PromotionsPage } from './pages/PromotionsPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { WithdrawalsPage } from './pages/WithdrawalsPage';
export function AdminApp(){return <Routes><Route element={<AdminLayout/>}><Route index element={<DashboardPage/>}/><Route path="books" element={<BooksPage/>}/><Route path="authors" element={<AuthorsPage/>}/><Route path="categories" element={<CategoriesPage/>}/><Route path="inventory" element={<InventoryPage/>}/><Route path="promotions" element={<PromotionsPage/>}/><Route path="campaigns" element={<CampaignsPage/>}/><Route path="campaigns/:id" element={<CampaignDetailPage/>}/><Route path="orders" element={<OrdersPage/>}/><Route path="orders/:id" element={<OrderDetailPage/>}/><Route path="users" element={<UsersPage/>}/><Route path="users/:id" element={<UserDetailPage/>}/><Route path="reviews" element={<ReviewsPage/>}/><Route path="withdrawals" element={<WithdrawalsPage/>}/><Route path="revenue" element={<RevenuePage/>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Route></Routes>}
