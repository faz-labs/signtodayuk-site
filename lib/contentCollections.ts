import { getAdminAuthHeaders } from './auth-context';
import { CmsPage, CmsPageInput, FaqItem, NavItem } from './types';

async function adminContentRequest<T>(
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  body?: unknown
): Promise<T> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function triggerStorefrontRevalidation(paths?: string[]): Promise<void> {
  try {
    await adminContentRequest('POST', '/api/admin/revalidate', { paths });
  } catch (err) {
    console.warn('Revalidation call warning:', err);
  }
}

export async function fetchAdminNavigation(): Promise<NavItem[]> {
  const data = await adminContentRequest<{ items: NavItem[] }>(
    'GET',
    '/api/admin/content?collection=navigation'
  );
  return data.items || [];
}

export async function saveAdminNavItem(item: NavItem): Promise<NavItem> {
  const data = await adminContentRequest<{ item: NavItem }>(
    'POST',
    '/api/admin/content',
    { collection: 'navigation', item }
  );
  return data.item;
}

export async function deleteAdminNavItem(id: string): Promise<void> {
  await adminContentRequest(
    'DELETE',
    `/api/admin/content?collection=navigation&id=${encodeURIComponent(id)}`
  );
}

export async function fetchAdminFaqs(): Promise<FaqItem[]> {
  const data = await adminContentRequest<{ items: FaqItem[] }>(
    'GET',
    '/api/admin/content?collection=faqs'
  );
  return data.items || [];
}

export async function saveAdminFaq(item: FaqItem): Promise<FaqItem> {
  const data = await adminContentRequest<{ item: FaqItem }>(
    'POST',
    '/api/admin/content',
    { collection: 'faqs', item }
  );
  return data.item;
}

export async function deleteAdminFaq(id: string): Promise<void> {
  await adminContentRequest(
    'DELETE',
    `/api/admin/content?collection=faqs&id=${encodeURIComponent(id)}`
  );
}

export async function fetchAdminPages(): Promise<CmsPage[]> {
  const data = await adminContentRequest<{ items: CmsPage[] }>(
    'GET',
    '/api/admin/content?collection=pages'
  );
  return data.items || [];
}

export async function saveAdminPage(item: CmsPageInput & { id?: string }): Promise<CmsPage> {
  const data = await adminContentRequest<{ item: CmsPage }>(
    'POST',
    '/api/admin/content',
    { collection: 'pages', item }
  );
  return data.item;
}

export async function deleteAdminPage(id: string): Promise<void> {
  await adminContentRequest(
    'DELETE',
    `/api/admin/content?collection=pages&id=${encodeURIComponent(id)}`
  );
}
