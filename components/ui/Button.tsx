'use client';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'ghost' | 'danger' | 'outline';

export default function Button({ variant = 'outline', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: 'bg-[#2962ff] text-white hover:bg-[#1e53e5]',
    ghost: 'text-[var(--text)] hover:bg-[var(--hover)]',
    danger: 'bg-[#f23645]/15 text-[#f23645] hover:bg-[#f23645]/25',
    outline: 'border border-[var(--border)] text-[var(--text)] hover:bg-[var(--hover)]',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}
