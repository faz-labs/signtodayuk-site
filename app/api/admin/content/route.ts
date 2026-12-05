import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminAuth } from '@/lib/adminAuth';
import {
  deleteBlogPostServer,
  deleteFaqServer,
  deleteFinishLibraryItemServer,
  deleteNavItemServer,
  deletePageServer,
  getBlogPostsServer,
  getFaqsServer,
  getFinishLibraryServer,
  getNavigationServer,
  getPagesServer,
  saveBlogPostServer,
  saveFaqServer,
  saveFinishLibraryItemServer,
  saveNavItemServer,
  savePageServer,
} from '@/lib/db.server';

export const dynamic = 'force-dynamic';

type SupportedCollection = 'navigation' | 'faqs' | 'pages' | 'finish_library' | 'posts';

function revalidateForCollection(collection: SupportedCollection, slug?: string) {
  revalidatePath('/', 'layout');
  revalidatePath('/');
  if (collection === 'faqs') {
    revalidatePath('/faqs');
    revalidatePath('/pages/faqs');
  } else if (collection === 'posts') {
    revalidatePath('/blog');
    if (slug) revalidatePath(`/blog/${slug.replace(/^\/+/, '')}`);
  } else if (collection === 'pages') {
    if (slug) {
      revalidatePath(`/${slug.replace(/^\/+/, '')}`);
      revalidatePath(`/pages/${slug.replace(/^\/+/, '')}`);
    }
    revalidatePath('/about');
    revalidatePath('/delivery');
    revalidatePath('/reseller-resources');
    revalidatePath('/privacy-policy');
    revalidatePath('/terms');
    revalidatePath('/cookies');
    revalidatePath('/environmental-policy');
    revalidatePath('/artwork');
    revalidatePath('/artwork/requirements');
    revalidatePath('/artwork/setup-guide');
  }
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const col = req.nextUrl.searchParams.get('collection') as SupportedCollection | null;
  try {
    if (col === 'navigation') {
      const items = await getNavigationServer(true);
      return NextResponse.json({ items });
    }
    if (col === 'faqs') {
      const items = await getFaqsServer(true);
      return NextResponse.json({ items });
    }
    if (col === 'pages') {
      const items = await getPagesServer(true);
      return NextResponse.json({ items });
    }
    if (col === 'finish_library') {
      const items = await getFinishLibraryServer();
      return NextResponse.json({ items });
    }
    if (col === 'posts') {
      const items = await getBlogPostsServer(true);
      return NextResponse.json({ items });
    }
    return NextResponse.json({ error: 'Unsupported collection.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to read collection.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const col = body?.collection as SupportedCollection | undefined;
    const item = body?.item;

    if (!item || typeof item !== 'object') {
      return NextResponse.json({ error: 'Missing item payload.' }, { status: 400 });
    }

    if (col === 'navigation') {
      const saved = await saveNavItemServer(item);
      revalidateForCollection('navigation');
      return NextResponse.json({ success: true, item: saved });
    }
    if (col === 'faqs') {
      const saved = await saveFaqServer(item);
      revalidateForCollection('faqs');
      return NextResponse.json({ success: true, item: saved });
    }
    if (col === 'pages') {
      const saved = await savePageServer(item);
      revalidateForCollection('pages', saved.slug);
      return NextResponse.json({ success: true, item: saved });
    }
    if (col === 'finish_library') {
      const saved = await saveFinishLibraryItemServer(item);
      return NextResponse.json({ success: true, item: saved });
    }
    if (col === 'posts') {
      const saved = await saveBlogPostServer(item);
      revalidateForCollection('posts', saved.slug);
      return NextResponse.json({ success: true, item: saved });
    }

    return NextResponse.json({ error: 'Unsupported collection.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save item.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const col = req.nextUrl.searchParams.get('collection') as SupportedCollection | null;
  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) {
    return NextResponse.json({ error: 'Missing document id.' }, { status: 400 });
  }

  try {
    if (col === 'navigation') {
      await deleteNavItemServer(id);
      revalidateForCollection('navigation');
      return NextResponse.json({ success: true });
    }
    if (col === 'faqs') {
      await deleteFaqServer(id);
      revalidateForCollection('faqs');
      return NextResponse.json({ success: true });
    }
    if (col === 'pages') {
      await deletePageServer(id);
      revalidateForCollection('pages');
      return NextResponse.json({ success: true });
    }
    if (col === 'finish_library') {
      await deleteFinishLibraryItemServer(id);
      return NextResponse.json({ success: true });
    }
    if (col === 'posts') {
      await deleteBlogPostServer(id);
      revalidateForCollection('posts');
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: 'Unsupported collection.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete item.' }, { status: 500 });
  }
}
