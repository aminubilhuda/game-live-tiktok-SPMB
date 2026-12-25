import { connection } from "next/server";

const PRIVATE_HOST_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1\]|::1)/i;

/**
 * Lightweight same-origin proxy for TikTok user profile pictures so Three.js
 * CanvasTexture can draw circular viewer avatars without browser CORS tainting.
 */
export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const target = (searchParams.get("url") || "").trim();

  if (!target || !/^https?:\/\//i.test(target)) {
    return new Response("Invalid URL", { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new Response("Malformed URL", { status: 400 });
  }

  if (PRIVATE_HOST_RE.test(parsed.hostname)) {
    return new Response("Blocked host", { status: 403 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);

    const upstream = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      return new Response("Upstream avatar unavailable", { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return new Response("Not an image", { status: 415 });
    }

    const buf = await upstream.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 2 * 1024 * 1024) {
      return new Response("Image size out of range", { status: 413 });
    }

    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=1800",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("Avatar fetch failed", { status: 504 });
  }
}
