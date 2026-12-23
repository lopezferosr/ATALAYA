import { Sidebar } from '@/components/Sidebar';
import { requireUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex h-dvh max-lg:flex-col">
      <Sidebar user={user} />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1240px] animate-fade-in px-8 py-8 max-sm:px-4 max-sm:py-5">{children}</div>
      </main>
    </div>
  );
}
