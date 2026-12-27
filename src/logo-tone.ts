const SAMPLE_SIZE_PX = 32;
const DARK_LUMINANCE = 70;
const MIN_DARK_SHARE = 0.6;
/** Above this the logo has a strong color of its own, such as a deep purple, and shows on a dark page. */
const MAX_COLORFULNESS = 100;

/** Whether a logo, given as RGBA pixels, would be hard to see on a dark page. */
export function isDarkLogo(pixels: ArrayLike<number>) {
  let colorfulness = 0;
  let dark = 0;
  let total = 0;

  for (let index = 0; index < pixels.length; index += 4) {
    const [red, green, blue, alpha] = [pixels[index], pixels[index + 1], pixels[index + 2], pixels[index + 3]];
    total += alpha;
    colorfulness += alpha * (Math.max(red, green, blue) - Math.min(red, green, blue));
    if (0.2126 * red + 0.7152 * green + 0.0722 * blue < DARK_LUMINANCE) {
      dark += alpha;
    }
  }

  return total > 0 && dark / total >= MIN_DARK_SHARE && colorfulness / total <= MAX_COLORFULNESS;
}

/** Loads an image again in a way that allows reading it, and fails when its host does not agree (CORS). */
export async function readPixels(url: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE_PX;
  canvas.height = SAMPLE_SIZE_PX;
  const context = canvas.getContext("2d");
  context?.drawImage(image, 0, 0, SAMPLE_SIZE_PX, SAMPLE_SIZE_PX);

  return context?.getImageData(0, 0, SAMPLE_SIZE_PX, SAMPLE_SIZE_PX).data ?? [];
}
