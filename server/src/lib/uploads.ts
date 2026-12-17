import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import sharp from "sharp";
import type { Request } from "express";
import { UPLOADS_DIR } from "../env.js";
import { AppError } from "./errors.js";

export const CAR_UPLOAD_DIR = path.join(UPLOADS_DIR, "cars");
export const CONTENT_UPLOAD_DIR = path.join(UPLOADS_DIR, "content");
export const SELL_LEAD_UPLOAD_DIR = path.join(UPLOADS_DIR, "sell-leads");
export const LOGO_UPLOAD_DIR = path.join(UPLOADS_DIR, "logos");
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ACCEPTED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCEPTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const LOGO_ACCEPTED_MIME = new Set([...ACCEPTED_MIME, "image/svg+xml"]);
const LOGO_ACCEPTED_EXTENSIONS = new Set([...ACCEPTED_EXTENSIONS, ".svg"]);

await fs.mkdir(CAR_UPLOAD_DIR, { recursive: true });
await fs.mkdir(CONTENT_UPLOAD_DIR, { recursive: true });
await fs.mkdir(SELL_LEAD_UPLOAD_DIR, { recursive: true });
await fs.mkdir(LOGO_UPLOAD_DIR, { recursive: true });

function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!ACCEPTED_MIME.has(file.mimetype) || !ACCEPTED_EXTENSIONS.has(extension)) {
    callback(
      AppError.badRequest("Upload a JPG, PNG or WebP image. Other formats are not supported.")
    );
    return;
  }
  callback(null, true);
}

/**
 * Local storage helper. Swapping this for S3/Cloudinary means replacing
 * `processCarImage` and `removeStoredFile`; the route contract stays the same.
 */
export const carImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 20 },
  fileFilter
});

export interface StoredCarImage {
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
}

function safeBaseName(slug: string): string {
  const base = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base.length > 0 ? base : "car";
}

/**
 * Re-encodes every upload to WebP and writes a 640px thumbnail.
 * Sharp's metadata check catches files that lie about their MIME type.
 */
export async function processCarImage(
  buffer: Buffer,
  originalName: string,
  slug: string
): Promise<StoredCarImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw AppError.badRequest("That image could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  const stem = `${safeBaseName(slug)}-${Date.now()}-${randomBytes(4).toString("hex")}`;
  const fileName = `${stem}.webp`;
  const thumbName = `${stem}-thumb.webp`;

  const full = await sharp(buffer)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(CAR_UPLOAD_DIR, fileName));

  const thumb = await sharp(buffer)
    .rotate()
    .resize({ width: 640, height: 640, fit: "cover", withoutEnlargement: true })
    .webp({ quality: 76, effort: 4 })
    .toFile(path.join(CAR_UPLOAD_DIR, thumbName));

  return {
    url: `/uploads/cars/${fileName}`,
    thumbnailUrl: `/uploads/cars/${thumbName}`,
    width: full.width,
    height: full.height ?? thumb.height
  };
}

/** Deletes one local upload. Ignores missing files and paths outside /uploads. */
export async function removeStoredFile(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith("/uploads/")) return;

  const resolved = path.resolve(UPLOADS_DIR, `.${url.slice("/uploads".length)}`);
  const relative = path.relative(UPLOADS_DIR, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return;

  try {
    await fs.unlink(resolved);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
  }
}

export const uploadLimits = { maxFileBytes: MAX_FILE_BYTES, acceptedMime: [...ACCEPTED_MIME] };

/* -------------------------------------------------------------------------- */
/* Content images (logos, banners, blog covers, SEO previews)                 */
/* -------------------------------------------------------------------------- */

export interface StoredContentImage {
  url: string;
  width: number;
  height: number | null;
}

export const contentImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter
});

/**
 * Re-encodes a content image to WebP. Wide images are capped at 2000px,
 * while square logo-style uploads are preserved up to 1024px.
 */
export async function processContentImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredContentImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw AppError.badRequest("That image could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a JPG, PNG or WebP image.");
  }

  const limit = Math.max(1024, Math.min(2000, metadata.width ?? 1600));
  const fileName = `content-${Date.now()}-${randomBytes(4).toString("hex")}.webp`;

  const output = await sharp(buffer)
    .rotate()
    .resize({ width: limit, height: limit * 2, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(CONTENT_UPLOAD_DIR, fileName));

  return {
    url: `/uploads/content/${fileName}`,
    width: output.width,
    height: output.height ?? null
  };
}

/* -------------------------------------------------------------------------- */
/* Sell-lead photos (public "sell your car" form, up to 6 images)             */
/* -------------------------------------------------------------------------- */

export interface StoredSellLeadImage {
  url: string;
  width: number;
  height: number;
}

/** Accepts at most six photos per submission, mirroring the form's limit. */
export const sellLeadPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 6 },
  fileFilter
});

/**
 * Re-encodes one sell-lead photo to WebP. The sharp metadata check rejects
 * files that lie about their type, exactly like car uploads.
 */
export async function processSellLeadImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredSellLeadImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload JPG, PNG or WebP photos only.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw AppError.badRequest("One of the photos could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw AppError.badRequest("Upload JPG, PNG or WebP photos only.");
  }

  const fileName = `sell-${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  const output = await sharp(buffer)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(path.join(SELL_LEAD_UPLOAD_DIR, fileName));

  return {
    url: `/uploads/sell-leads/${fileName}`,
    width: output.width,
    height: output.height ?? output.width
  };
}

/* -------------------------------------------------------------------------- */
/* Client logos (max 2 MB; SVG is rasterised to WebP by sharp, never stored)  */
/* -------------------------------------------------------------------------- */

export interface StoredLogoImage {
  url: string;
  width: number;
  height: number;
}

function logoFileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!LOGO_ACCEPTED_MIME.has(file.mimetype) || !LOGO_ACCEPTED_EXTENSIONS.has(extension)) {
    callback(
      AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo. Other formats are not supported.")
    );
    return;
  }
  callback(null, true);
}

export const logoImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO_BYTES, files: 1 },
  fileFilter: logoFileFilter
});

/**
 * Re-encodes a client logo to WebP. SVG uploads are rasterised by sharp, so
 * any script or external reference in the source never reaches the site;
 * the stored file is always a plain WebP image.
 */
export async function processLogoImage(
  buffer: Buffer,
  originalName: string
): Promise<StoredLogoImage> {
  const extension = path.extname(originalName).toLowerCase();
  if (!LOGO_ACCEPTED_EXTENSIONS.has(extension)) {
    throw AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw AppError.badRequest("That logo could not be read. Try a different file.");
  }

  if (!metadata.format || !["jpeg", "png", "webp", "svg"].includes(metadata.format)) {
    throw AppError.badRequest("Upload a PNG, JPG, WebP or SVG logo.");
  }

  const fileName = `logo-${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  const input = metadata.format === "svg" ? sharp(buffer, { density: 200 }) : sharp(buffer);
  const output = await input
    .rotate()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, effort: 4 })
    .toFile(path.join(LOGO_UPLOAD_DIR, fileName));

  return {
    url: `/uploads/logos/${fileName}`,
    width: output.width,
    height: output.height ?? output.width
  };
}
