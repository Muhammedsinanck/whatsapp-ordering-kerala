/**
 * Client-side image compression and upload helper.
 * Compresses large mobile camera photos cleanly before uploading to /api/upload.
 */

const MAX_DIMENSION = 1400;
const TARGET_QUALITY = 0.9;
const SKIP_COMPRESSION_BYTES = 350 * 1024; // 350 KB

export async function compressImageFile(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    file.type === 'image/gif' ||
    file.size <= SKIP_COMPRESSION_BYTES ||
    !file.type.startsWith('image/')
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        URL.revokeObjectURL(objectUrl);
        let { width, height } = img;
        if (width <= MAX_DIMENSION && height <= MAX_DIMENSION && file.size <= 900 * 1024) {
          resolve(file);
          return;
        }

        if (width > height && width > MAX_DIMENSION) {
          height = Math.round((height * MAX_DIMENSION) / width);
          width = MAX_DIMENSION;
        } else if (height >= width && height > MAX_DIMENSION) {
          width = Math.round((width * MAX_DIMENSION) / height);
          height = MAX_DIMENSION;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const cleanName = file.name.replace(/\.[^.]+$/, '') + (outputType === 'image/png' ? '.png' : '.jpg');
            resolve(new File([blob], cleanName, { type: outputType, lastModified: Date.now() }));
          },
          outputType,
          TARGET_QUALITY
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function uploadProductImage(file: File): Promise<string> {
  const prepared = await compressImageFile(file);
  const data = new FormData();
  data.set('file', prepared);

  const res = await fetch('/api/upload', { method: 'POST', body: data });
  if (!res.ok) {
    throw new Error('Picture upload failed');
  }
  const json = await res.json();
  if (!json?.url) throw new Error('Invalid upload response');
  return json.url as string;
}
