import type { RouteObject } from 'react-router-dom';

import { AiInsightsPage } from '@/features/ai-insights/ai-insights-page';
import { CategoriesPage } from '@/features/categories/categories-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { DeliveriesPage } from '@/features/deliveries/deliveries-page';
import { OrderDetailsPage } from '@/features/orders/order-details-page';
import { OrdersPage } from '@/features/orders/orders-page';
import { ProductsPage } from '@/features/products/products-page';
import { SellersPage } from '@/features/sellers/sellers-page';

import { AppLayout } from './app-layout';
import { NotFoundPage } from './not-found-page';

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/orders', element: <OrdersPage /> },
      { path: '/orders/:id', element: <OrderDetailsPage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/sellers', element: <SellersPage /> },
      { path: '/deliveries', element: <DeliveriesPage /> },
      { path: '/ai-insights', element: <AiInsightsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
