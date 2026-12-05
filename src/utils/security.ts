const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const ALLOWED_IMAGE_EXTS = /\.(png|jpe?g|webp|gif)$/i;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_FONT_EXTS = /\.(ttf|otf|woff|woff2)$/i;
const MAX_FONT_BYTES = 6 * 1024 * 1024; // 6 MB

export interface FileValidationResult {
  ok: boolean;
  error?: string;
  dataUrl?: string;
}

function matchesImageMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return true;
  }
  // GIF: GIF87a or GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function validateAndReadImageFile(file: File): Promise<FileValidationResult> {
  if (!file) {
    return { ok: false, error: 'কোনো ইমেজ ফাইল পাওয়া যায়নি।' };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'ফাইলটি খালি বা নষ্ট।' };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'ছবির সাইজ সর্বোচ্চ ১০ এমবি (10 MB) পর্যন্ত হতে পারবে।' };
  }

  const mime = (file.type || '').toLowerCase();
  const hasValidMime = mime ? ALLOWED_IMAGE_MIMES.has(mime) : false;
  const hasValidExt = ALLOWED_IMAGE_EXTS.test(file.name || '');

  if (!hasValidMime && !hasValidExt) {
    return { ok: false, error: 'শুধুমাত্র PNG, JPG, WEBP অথবা GIF ফরম্যাটের ছবি আপলোড করা যাবে।' };
  }

  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuf);
    if (!matchesImageMagicBytes(headerBytes)) {
      return { ok: false, error: 'অবৈধ বা ক্ষতিকর ইমেজ ফাইল শনাক্ত হয়েছে। অনুগ্রহ করে আসল PNG/JPG ছবি দিন।' };
    }
  } catch {
    return { ok: false, error: 'ইমেজ ফাইলটি পড়া সম্ভব হয়নি।' };
  }

  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        if (!res.startsWith('data:image/')) {
          reject(new Error('Invalid data URL'));
          return;
        }
        resolve(res);
      };
      reader.onerror = () => reject(new Error('Read error'));
      reader.readAsDataURL(file);
    });

    // Verify image actually decodes safely in browser
    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth < 1 || img.naturalHeight < 1) {
          reject(new Error('Empty image dimensions'));
          return;
        }
        resolve();
      };
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = dataUrl;
    });

    return { ok: true, dataUrl };
  } catch {
    return { ok: false, error: 'ছবিটি লোড করা যায়নি। ফাইলটি নষ্ট হতে পারে।' };
  }
}

export function validateFontFile(file: File): { ok: boolean; error?: string } {
  if (!file) return { ok: false, error: 'ফন্ট ফাইল পাওয়া যায়নি।' };
  if (file.size <= 0 || file.size > MAX_FONT_BYTES) {
    return { ok: false, error: 'ফন্ট ফাইলের সাইজ সর্বোচ্চ ৬ এমবি (6 MB) হতে পারবে।' };
  }
  if (!ALLOWED_FONT_EXTS.test(file.name || '')) {
    return { ok: false, error: 'শুধুমাত্র .ttf, .otf, .woff অথবা .woff2 ফন্ট আপলোড করা যাবে।' };
  }
  return { ok: true };
}

export function sanitizeTextInput(input: string, maxLength = 800): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLength);
}

export function isSafeMediaSrc(src: string): boolean {
  const trimmed = String(src || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return false;
}
