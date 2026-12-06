import { NextRequest, NextResponse } from 'next/server';
import { createPresignedUploadUrl, getS3Config } from '@/lib/s3';
import { checkRateLimit, verifyAdminAuth } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const ALLOWED_EXTENSIONS: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  ai: 'application/illustrator',
  eps: 'application/postscript',
  tiff: 'image/tiff',
  tif: 'image/tiff',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm']);
const ALLOWED_FOLDERS = new Set(['orders', 'templates', 'videos', 'posters']);

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB (documents / images)
const MAX_VIDEO_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB (MP4 / WebM product videos)

/**
 * POST /api/upload/presign
 * Generates an AWS S3 presigned PUT URL for CMS admin uploads (up to 50MB, or 200MB for MP4/WebM videos).
 * Restricted to authenticated CMS admins with strict extension + content-type mapping.
 */
export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(req, { bucket: 'upload' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many presign requests. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const { fileName, fileType, fileSize, folder } = body;

    if (!fileName || typeof fileName !== 'string') {
      return NextResponse.json(
        { error: 'Please provide a valid file name.' },
        { status: 400 }
      );
    }

    const extMatch = fileName.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : '';

    if (!ext || !ALLOWED_EXTENSIONS[ext]) {
      return NextResponse.json(
        {
          error: `Unsupported file type ".${ext}". Please upload PDF, JPG, PNG, WebP, AI, EPS, TIFF, SVG, MP4, or WebM.`,
        },
        { status: 400 }
      );
    }

    const isVideo = VIDEO_EXTENSIONS.has(ext);
    const maxBytes = isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
    const numericSize = Number(fileSize);
    if (
      fileSize !== undefined &&
      (!Number.isFinite(numericSize) || numericSize <= 0 || numericSize > maxBytes)
    ) {
      return NextResponse.json(
        {
          error: `File size exceeds ${isVideo ? '200 MB' : '50 MB'} limit or is invalid.`,
        },
        { status: 400 }
      );
    }

    const config = getS3Config();
    if (!config.isConfigured) {
      return NextResponse.json(
        { error: 'S3 cloud storage is not configured on the server.', fallback: true },
        { status: 503 }
      );
    }

    // Derive ContentType from our validated allowlist (ignore dangerous MIME like text/html)
    const canonicalType = ALLOWED_EXTENSIONS[ext];
    const requestedType = typeof fileType === 'string' ? fileType.trim().toLowerCase() : '';
    const contentType =
      requestedType === canonicalType ||
      (ext === 'jpg' && requestedType === 'image/jpg')
        ? canonicalType
        : canonicalType;

    const requestedFolder = typeof folder === 'string' ? folder.trim().toLowerCase() : '';
    const resolvedFolder = ALLOWED_FOLDERS.has(requestedFolder)
      ? requestedFolder
      : isVideo
      ? 'videos'
      : 'orders';

    const presigned = await createPresignedUploadUrl({
      fileName,
      contentType,
      folder: resolvedFolder,
    });

    return NextResponse.json({
      success: true,
      uploadUrl: presigned.uploadUrl,
      key: presigned.key,
      downloadUrl: presigned.downloadUrl,
      publicUrl: presigned.publicUrl,
      contentType,
      bucket: presigned.bucket,
    });
  } catch (error: any) {
    console.error('Presign API error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate secure upload credentials.' },
      { status: 500 }
    );
  }
}
