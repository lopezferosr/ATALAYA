'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, Boxes, ClipboardList, LayoutDashboard, LifeBuoy, LogOut, Plug, Plus, Store, Truck, Wallet } from 'lucide-react';
import { cx } from './ui';

const NAV = [
  { href: '/', label: 'Panel', icon: LayoutDashboard },
  { href: '/tiendas', label: 'Mis tiendas', icon: Store },
  { href: '/pedidos', label: 'Pedidos e inventario', icon: Boxes },
  { href: '/finanzas', label: 'Costes y márgenes', icon: Wallet },
  { href: '/analitica', label: 'Analítica', icon: BarChart3 },
  { href: '/proveedores', label: 'Proveedores', icon: Truck },
  { href: '/atencion', label: 'Atención al cliente', icon: LifeBuoy },
  { href: '/tareas', label: 'Historial de tareas', icon: ClipboardList },
  { href: '/integraciones', label: 'Integraciones', icon: Plug },
];

export function Sidebar({ user }: { user: { name: string; email: string } }) {
  const path = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }
  return (
    <aside className="flex shrink-0 flex-col border-line bg-white max-lg:border-b lg:h-full lg:w-64 lg:border-r">
      <div className="flex h-16 items-center gap-2.5 px-5 max-lg:h-14 max-lg:px-4">
        <div className="grid size-8 place-items-center rounded-lg bg-ink text-white">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-ink">Atalaya Commerce</p>
          <p className="text-[11px] text-ink-3">Tu empresa de ecommerce</p>
        </div>
        <button onClick={logout} className="ml-auto rounded-md p-2 text-ink-3 lg:hidden" aria-label="Cerrar sesión"><LogOut size={17} /></button>
      </div>
      <div className="px-3 pb-3 max-lg:hidden">
        <Link href="/tiendas/nueva" className="flex h-9 items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-white shadow-sm transition hover:bg-brand-ink">
          <Plus size={16} /> Crear nueva tienda
        </Link>
      </div>
      <nav className="flex-1 px-3 max-lg:flex max-lg:gap-1 max-lg:overflow-x-auto max-lg:pb-2 lg:space-y-0.5 lg:overflow-y-auto" aria-label="Secciones">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cx('flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-sm transition', active(href) ? 'bg-canvas font-medium text-ink' : 'text-ink-2 hover:bg-canvas/70 hover:text-ink')}
            aria-current={active(href) ? 'page' : undefined}
          >
            <Icon size={17} className={active(href) ? 'text-brand' : 'text-ink-3'} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-line p-4 max-lg:hidden">
        <div className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{user.name.slice(0, 1).toUpperCase()}</div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-ink">{user.name}</p>
          <p className="truncate text-xs text-ink-3">{user.email}</p>
        </div>
        <button onClick={logout} className="rounded-md p-1.5 text-ink-3 hover:bg-canvas hover:text-ink" aria-label="Cerrar sesión" title="Cerrar sesión">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
