'use client';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'ghost' | 'danger' | 'outline';

export default function Button({ variant = 'outline', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: 'bg-[var(--accent)] text-white shadow-sm hover:bg-[var(--accent-hover)]',
    ghost: 'text-[var(--text)] hover:bg-[var(--hover)]',
    danger: 'bg-[var(--down)]/10 text-[var(--down)] hover:bg-[var(--down)]/20',
    outline: 'bg-[var(--hover)] text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text)_10%,transparent)]',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}
