'use client';

import React, { createContext, useContext, useState } from 'react';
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
}

const StorefrontContext = createContext<StorefrontContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  selectedMaterialSlug: '',
  setSelectedMaterialSlug: () => {},
  breadcrumbs: null,
  setBreadcrumbs: () => {},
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

  return (
    <StorefrontContext.Provider
      value={{
        settings,
        selectedMaterialSlug,
        setSelectedMaterialSlug,
        breadcrumbs,
        setBreadcrumbs,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  return useContext(StorefrontContext);
}
