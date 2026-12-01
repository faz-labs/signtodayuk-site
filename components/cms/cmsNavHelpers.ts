import {
  deleteAdminNavItem as delNav,
  fetchAdminNavigation,
} from '@/lib/contentCollections';

export async function fetchAdminNavItemsSafe() {
  return fetchAdminNavigation();
}

export async function deleteAdminNavItem(id: string) {
  return delNav(id);
}
