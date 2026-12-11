import { formatBytes } from './format';

const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_EDGE = 1400;
const RETRY_EDGE = 1050;
const MAX_DATA_URL_LENGTH = 520_000;

export interface PreparedImage {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  mimeType: string;
}

interface EncodedImage {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('That image could not be decoded. Try a JPEG or PNG capture.'));
    };
    image.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not compress that image.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the compressed image.'));
    reader.readAsDataURL(blob);
  });
}

async function encode(image: HTMLImageElement, maxEdge: number, quality: number): Promise<EncodedImage> {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available in this browser.');
  context.drawImage(image, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, quality);
  const dataUrl = await blobToDataUrl(blob);
  return { dataUrl, width, height, bytes: blob.size };
}

/**
 * Downscale + re-encode in the browser before upload. This keeps AI payloads
 * small, respects the free tier, and reduces Supabase storage usage.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(`That image is ${formatBytes(file.size)}. Please use one under 15 MB.`);
  }

  const image = await loadImage(file);
  let encoded = await encode(image, MAX_EDGE, 0.78);

  if (encoded.dataUrl.length > MAX_DATA_URL_LENGTH) {
    encoded = await encode(image, RETRY_EDGE, 0.64);
  }

  return { ...encoded, mimeType: 'image/jpeg' };
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('Invalid image data URL.');

  const [, mimeType, base64] = match;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.round((base64.length * 3) / 4);
}
