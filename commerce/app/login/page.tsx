import { redirect } from 'next/navigation';
import { getCurrentUser, hasAnyUser } from '@/lib/server/auth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  const setup = !(await hasAnyUser());
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 grid size-11 place-items-center rounded-xl bg-ink text-white">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{setup ? 'Configura tu plataforma' : 'Atalaya Commerce'}</h1>
          <p className="mt-1 text-sm text-ink-3">{setup ? 'Crea la cuenta de propietario. Solo se puede hacer una vez.' : 'Inicia sesión en tu empresa de ecommerce.'}</p>
        </div>
        <LoginForm setup={setup} needsToken={setup && !!process.env.SETUP_TOKEN} />
      </div>
    </div>
  );
}
