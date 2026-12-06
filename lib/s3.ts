import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getEnvValue(key: string): string {
  const val = process.env[key];
  return val && typeof val === 'string' ? val.trim() : '';
}

export function getS3Config() {
  const accessKeyId = getEnvValue('AWS_ACCESS_KEY_ID');
  const secretAccessKey = getEnvValue('AWS_SECRET_ACCESS_KEY');
  const region = getEnvValue('AWS_REGION') || 'eu-west-2';
  const bucketName =
    getEnvValue('AWS_S3_BUCKET_NAME') ||
    getEnvValue('S3_BUCKET_NAME') ||
    getEnvValue('AWS_BUCKET_NAME');
  const cloudFrontDomain =
    getEnvValue('AWS_CLOUDFRONT_DOMAIN') ||
    getEnvValue('NEXT_PUBLIC_CLOUDFRONT_DOMAIN');

  return {
    accessKeyId,
    secretAccessKey,
    region,
    bucketName,
    cloudFrontDomain,
    isConfigured: Boolean(accessKeyId && secretAccessKey && bucketName),
  };
}

let cachedS3Client: S3Client | null = null;

export function getS3Client(): S3Client {
  const config = getS3Config();

  if (!config.isConfigured) {
    throw new Error(
      'AWS S3 is not configured. Missing AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, or AWS_BUCKET_NAME in environment.'
    );
  }

  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  return cachedS3Client;
}

export interface UploadResult {
  url: string;
  key: string;
  bucket: string;
}

/**
 * Uploads a file buffer directly to the S3 bucket under the "Sign Today" folder.
 */
export async function uploadBufferToS3(params: {
  buffer: Buffer;
  fileName: string;
  contentType: string;
  key?: string;
}): Promise<UploadResult> {
  const config = getS3Config();
  const s3 = getS3Client();

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const { baseName, ext } = sanitizeS3BaseName(params.fileName);

  // Store CMS assets under the "Sign Today" prefix
  const s3Key = params.key || `Sign Today/${timestamp}-${randomSuffix}-${baseName}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: s3Key,
    Body: params.buffer,
    ContentType: params.contentType || 'image/jpeg',
    CacheControl: 'public, max-age=31536000, immutable',
  });

  await s3.send(command);

  // Construct URL via CloudFront or S3
  const encodedKey = s3Key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  let publicUrl: string;
  if (config.cloudFrontDomain) {
    const cleanDomain = config.cloudFrontDomain
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    publicUrl = `https://${cleanDomain}/${encodedKey}`;
  } else {
    publicUrl = `https://${config.bucketName}.s3.${config.region}.amazonaws.com/${encodedKey}`;
  }

  return {
    url: publicUrl,
    key: s3Key,
    bucket: config.bucketName,
  };
}

export function sanitizeS3BaseName(fileName: string): { baseName: string; ext: string } {
  const justName = fileName.split(/[\\/]/).pop() || 'file';
  const extMatch = justName.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'bin';
  const baseName =
    justName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/^_+|_+$/g, '')
      .substring(0, 60) || 'upload';
  return { baseName, ext };
}

/**
 * Builds a fixed server-controlled S3 key under `orders/YYYY/MM/<uuid>-<name>.<ext>`.
 * Never trusts client-supplied folder paths or keys.
 */
export function buildOrderS3Key(fileName: string): string {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const uuid =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const { baseName, ext } = sanitizeS3BaseName(fileName);
  return `orders/${year}/${month}/${uuid}-${baseName}.${ext}`;
}

/**
 * Creates a presigned PUT upload URL so the browser can upload files directly to S3 up to 50MB.
 * Keeps bucket private and bypasses Vercel 4.5MB request body limit.
 */
export async function createPresignedUploadUrl(params: {
  fileName: string;
  contentType: string;
  folder?: string;
}): Promise<{
  uploadUrl: string;
  key: string;
  downloadUrl: string;
  publicUrl: string;
  bucket: string;
}> {
  const config = getS3Config();
  const s3 = getS3Client();

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const { baseName, ext } = sanitizeS3BaseName(params.fileName);

  const safeFolder = (params.folder || 'UploadOrders').replace(/[^a-zA-Z0-9_/-]/g, '');
  const isPublicCmsAsset =
    safeFolder === 'videos' || safeFolder === 'posters' || safeFolder === 'templates';
  const key =
    safeFolder === 'orders'
      ? buildOrderS3Key(params.fileName)
      : isPublicCmsAsset
      ? `Sign Today/${safeFolder}/${timestamp}-${randomSuffix}-${baseName}.${ext}`
      : `${safeFolder || 'UploadOrders'}/${timestamp}-${randomSuffix}-${baseName}.${ext}`;

  // Presigned PUT URL for browser direct upload (valid for 15 minutes)
  const putCommand = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(s3, putCommand, { expiresIn: 900 });

  // Permanent public CloudFront / S3 URL for public CMS media assets
  const encodedKey = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const publicUrl = config.cloudFrontDomain
    ? `https://${config.cloudFrontDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}/${encodedKey}`
    : `https://${config.bucketName}.s3.${config.region}.amazonaws.com/${encodedKey}`;

  // Presigned GET URL for private order downloads (valid for 7 days)
  const getCommand = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
  });

  const signedGetUrl = await getSignedUrl(s3, getCommand, { expiresIn: 604800 });

  return {
    uploadUrl,
    key,
    downloadUrl: isPublicCmsAsset ? publicUrl : signedGetUrl,
    publicUrl,
    bucket: config.bucketName,
  };
}

/**
 * Creates a fresh presigned GET download URL for an existing S3 key.
 */
export async function createPresignedDownloadUrl(key: string, expiresIn: number = 604800): Promise<string> {
  const config = getS3Config();
  const s3 = getS3Client();

  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: key,
  });

  return getSignedUrl(s3, command, { expiresIn });
}

/**
 * Downloads a file buffer from S3 for attaching to emails (if file <= 10MB).
 */
export async function downloadBufferFromS3(key: string): Promise<Buffer | null> {
  const config = getS3Config();
  const s3 = getS3Client();

  try {
    const command = new GetObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    });
    const response = await s3.send(command);
    if (!response.Body) return null;

    const byteArray = await response.Body.transformToByteArray();
    return Buffer.from(byteArray);
  } catch (err) {
    console.warn(`Failed to download buffer from S3 for key ${key}:`, err);
    return null;
  }
}

