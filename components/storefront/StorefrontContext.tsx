'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { SiteSettings } from '@/lib/types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';

export interface BreadcrumbCrumb {
  label: string;
  href?: string;
}

interface StorefrontContextValue {
  settings: SiteSettings;
  selectedMaterialSlug: string;
  setSelectedMaterialSlug: (slug: string) => void;
  breadcrumbs: BreadcrumbCrumb[] | null;
  setBreadcrumbs: (crumbs: BreadcrumbCrumb[] | null) => void;
  calculatorOpen: boolean;
  calculatorMaterialSlug: string;
  openCalculator: (materialSlug?: string) => void;
  closeCalculator: () => void;
}

const StorefrontContext = createContext<StorefrontContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  selectedMaterialSlug: '',
  setSelectedMaterialSlug: () => {},
  breadcrumbs: null,
  setBreadcrumbs: () => {},
  calculatorOpen: false,
  calculatorMaterialSlug: '',
  openCalculator: () => {},
  closeCalculator: () => {},
});

export function StorefrontProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: React.ReactNode;
}) {
  const [selectedMaterialSlug, setSelectedMaterialSlug] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbCrumb[] | null>(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorMaterialSlug, setCalculatorMaterialSlug] = useState('');

  const openCalculator = useCallback((materialSlug?: string) => {
    if (materialSlug) {
      setCalculatorMaterialSlug(materialSlug);
    }
    setCalculatorOpen(true);
  }, []);

  const closeCalculator = useCallback(() => {
    setCalculatorOpen(false);
  }, []);

  return (
    <StorefrontContext.Provider
      value={{
        settings,
        selectedMaterialSlug,
        setSelectedMaterialSlug,
        breadcrumbs,
        setBreadcrumbs,
        calculatorOpen,
        calculatorMaterialSlug,
        openCalculator,
        closeCalculator,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  return useContext(StorefrontContext);
}
