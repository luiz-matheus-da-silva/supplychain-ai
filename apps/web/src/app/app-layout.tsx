import {
  BrainCircuit,
  LayoutDashboard,
  Package,
  ReceiptText,
  Shapes,
  Store,
  Truck,
} from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';

import { ThemeToggle } from '@/components/shared/theme-toggle';
import logoMark from '@/assets/brand/supplychain-ai-mark.png';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';

const NAVIGATION = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/orders', label: 'Pedidos', icon: ReceiptText },
  { to: '/products', label: 'Produtos', icon: Package },
  { to: '/categories', label: 'Categorias', icon: Shapes },
  { to: '/sellers', label: 'Vendedores', icon: Store },
  { to: '/deliveries', label: 'Entregas', icon: Truck },
  { to: '/ai-insights', label: 'AI Insights', icon: BrainCircuit },
];

const isCurrent = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

function Navigation() {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();

  return (
    <nav aria-label="Principal">
      <SidebarMenu className="gap-1">
        {NAVIGATION.map(({ to, label, icon: Icon }) => {
          const active = isCurrent(pathname, to);
          return (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                asChild
                isActive={active}
                className="h-11 data-active:bg-primary/15 data-active:font-medium data-active:text-sidebar-primary md:h-9"
              >
                <Link
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpenMobile(false)}
                >
                  <Icon />
                  <span>{label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  const section = NAVIGATION.find(({ to }) => isCurrent(pathname, to))?.label ?? 'Página';

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="gap-3 px-4 py-5">
          {/* O símbolo tem azul-marinho: sobre a sidebar escura ele precisa de um fundo claro. */}
          <Link
            to="/"
            aria-label="SupplyChainAI, ir ao dashboard"
            className="flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-foreground">
              <img src={logoMark} alt="" width={32} height={32} className="size-8" />
            </span>
            <span className="text-lg font-bold tracking-tight">SupplyChainAI</span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <Navigation />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="px-4 py-3 text-xs text-muted-foreground">
          Dataset Olist · histórico 2016–2018
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="flex h-12 items-center gap-2 border-b px-4">
          <SidebarTrigger aria-label="Alternar menu" className="size-11 md:size-8" />
          <p className="text-sm text-muted-foreground">{section}</p>
          <ThemeToggle />
        </header>
        <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
