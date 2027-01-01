// Addresses for the wiki's pictures, shared by the site and the warm-up job so
// both ask for exactly the same copies.

// Fandom's image server resizes on request. The originals are full-size
// renders, often megabytes each, for a 220px card.
export function resizedImage(url, width) {
  return url.replace(/\/revision\/latest(?=\?|$)/, `/revision/latest/scale-to-width-down/${width}`);
}

// The widths Vercel may make, matching "images.sizes" in vercel.json. Every
// extra width is another copy of each picture to make and store, so the
// components' widths round up to one of these few.
export const VERCEL_WIDTHS = [256, 480, 640, 1080];
const VERCEL_QUALITY = 75; // must be in "images.qualities"

export function vercelImage(url, width) {
  const w = VERCEL_WIDTHS.find((size) => size >= width) ?? VERCEL_WIDTHS[VERCEL_WIDTHS.length - 1];
  // Vercel fetches Fandom's resized copy, not the multi-megabyte original.
  return `/_vercel/image?url=${encodeURIComponent(resizedImage(url, w))}&w=${w}&q=${VERCEL_QUALITY}`;
}

// The first visitor to want a picture waits while Fandom resizes it and Vercel
// converts it, which can take seconds. Asking for it ahead of time means they
// get the finished copy. Covers links and pins (256), cards (480) and opened
// cards (1080).
const WARM_WIDTHS = [256, 480, 1080];

export async function warmPictures(site, urls, { timeLimitMs = 60_000 } = {}) {
  const deadline = Date.now() + timeLimitMs;
  const queue = urls.flatMap((url) => WARM_WIDTHS.map((width) => vercelImage(url, width)));
  const result = { ready: 0, made: 0, failed: 0, skipped: 0 };
  async function worker() {
    for (let path = queue.shift(); path; path = queue.shift()) {
      if (Date.now() > deadline) {
        result.skipped++;
        continue;
      }
      try {
        // Same formats a browser asks for, or Vercel would store another copy.
        const res = await fetch(new URL(path, site), {
          headers: { accept: "image/avif,image/webp,image/apng,*/*;q=0.8" },
          signal: AbortSignal.timeout(20_000),
        });
        await res.arrayBuffer();
        if (!res.ok) result.failed++;
        else if (res.headers.get("x-vercel-cache") === "HIT") result.ready++;
        else result.made++;
      } catch {
        result.failed++;
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return result;
}
