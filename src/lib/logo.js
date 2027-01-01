const MAX_W = 900;
const MAX_H = 360;

/**
 * Turns an uploaded logo (PNG, JPG, SVG or WebP) into a PNG small enough to
 * keep in the browser and sharp enough to print.
 */
export async function readLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || MAX_W;
    const h = img.naturalHeight || MAX_H;
    // SVGs scale up cleanly; photos and PNGs are only ever scaled down.
    const limit = file.type === "image/svg+xml" ? Infinity : 1;
    const scale = Math.min(MAX_W / w, MAX_H / h, limit);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    throw new Error("That file couldn't be read as an image. Use a PNG, JPG or SVG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
