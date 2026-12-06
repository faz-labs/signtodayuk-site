'use client';

import React from 'react';
import { useStorefront } from './StorefrontContext';

interface CalculatorActionButtonProps {
  label: string;
  materialSlug?: string;
  className?: string;
}

export function CalculatorActionButton({
  label,
  materialSlug,
  className = 'inline-block px-5 py-2.5 rounded-[4px] bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-[#13171b] text-[13px] font-bold transition-colors shadow-md cursor-pointer',
}: CalculatorActionButtonProps) {
  const { openCalculator } = useStorefront();
  return (
    <button
      type="button"
      onClick={() => openCalculator(materialSlug)}
      className={className}
    >
      {label}
    </button>
  );
}
