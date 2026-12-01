import { NextRequest, NextResponse } from 'next/server';
import { getS3Config, uploadBufferToS3 } from '@/lib/s3';
import { checkRateLimit, verifyAdminAuth } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per CMS image
const MAX_FILES_PER_BATCH = 20;
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp|gif|svg|avif|bmp|tiff)$/i;
const ALLOWED_IMAGE_MIME_PREFIXES = ['image/'];

function isAllowedImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime =
    mime === '' || ALLOWED_IMAGE_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
  const hasAllowedExt = ALLOWED_IMAGE_EXT.test(file.name);
  return hasAllowedExt && hasAllowedMime;
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const config = getS3Config();
  return NextResponse.json({
    isConfigured: config.isConfigured,
    region: config.region,
    bucketName: config.bucketName || null,
    cloudFrontDomain: config.cloudFrontDomain || null,
    hasAccessKey: Boolean(config.accessKeyId),
    hasSecretKey: Boolean(config.secretAccessKey),
    folder: 'Sign Today',
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(req, { bucket: 'upload' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many upload requests. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const config = getS3Config();
    const formData = await req.formData();
    const uploadedFiles: File[] = [];

    // Support both 'files' (multiple) and 'file' (single)
    const filesList = formData.getAll('files');
    const singleFile = formData.getAll('file');

    for (const item of [...filesList, ...singleFile]) {
      if (item instanceof File && item.size > 0) {
        uploadedFiles.push(item);
      }
    }

    if (uploadedFiles.length === 0) {
      return NextResponse.json(
        { error: 'No image files provided for upload.' },
        { status: 400 }
      );
    }

    if (uploadedFiles.length > MAX_FILES_PER_BATCH) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES_PER_BATCH} files allowed per batch.` },
        { status: 400 }
      );
    }

    for (const file of uploadedFiles) {
      if (!isAllowedImageFile(file)) {
        return NextResponse.json(
          { error: `File "${file.name}" is not a supported image format.` },
          { status: 400 }
        );
      }
      if (file.size > MAX_IMAGE_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 15 MB size limit.` },
          { status: 400 }
        );
      }
    }

    let uploadResults: Array<{ url: string; key: string; name: string }> = [];

    if (config.isConfigured) {
      try {
        for (const file of uploadedFiles) {
          const arrayBuffer = await file.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);

          const result = await uploadBufferToS3({
            buffer,
            fileName: file.name,
            contentType: file.type || 'image/webp',
          });

          uploadResults.push({
            url: result.url,
            key: result.key,
            name: file.name,
          });
        }

        return NextResponse.json({
          success: true,
          urls: uploadResults.map((r) => r.url),
          files: uploadResults,
          storage: 's3',
        });
      } catch (s3Error: any) {
        console.warn('S3 upload encountered an error, falling back to local public storage:', s3Error);
        uploadResults = [];
      }
    }

    const fs = await import('node:fs/promises');
    const path = await import('node:path');

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadsDir, { recursive: true });

    for (const file of uploadedFiles) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const cleanName = path.basename(file.name).replace(/[^a-zA-Z0-9.-]/g, '_');
      const uniqueName = `${Date.now()}-${cleanName}`;
      const filePath = path.join(uploadsDir, uniqueName);

      await fs.writeFile(filePath, buffer);

      const publicUrl = `/uploads/${uniqueName}`;
      uploadResults.push({
        url: publicUrl,
        key: uniqueName,
        name: file.name,
      });
    }

    return NextResponse.json({
      success: true,
      urls: uploadResults.map((r) => r.url),
      files: uploadResults,
      storage: 'local',
    });
  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json(
      {
        error: error.message || 'Failed to process image upload.',
      },
      { status: 500 }
    );
  }
}
