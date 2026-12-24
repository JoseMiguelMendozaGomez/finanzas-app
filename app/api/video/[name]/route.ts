import { getCloudflareContext } from "@opennextjs/cloudflare";

// Los archivos estáticos del Worker siempre responden el archivo entero (200) aunque el
// navegador pida un pedazo ("Range"). Safari en iPhone necesita respuestas 206 para
// reproducir un video, así que los videos de /usar-como-app se sirven desde aquí.
const VIDEOS = new Set(["inverza-ios.mp4", "inverza-android.mp4"]);

type AssetsBinding = { fetch: (input: Request | string | URL) => Promise<Response> };

async function loadVideo(name: string, requestUrl: string): Promise<ArrayBuffer | null> {
  const url = new URL(`/videos/${name}`, requestUrl);
  let res: Response;
  try {
    const assets = (getCloudflareContext().env as { ASSETS?: AssetsBinding }).ASSETS;
    res = assets ? await assets.fetch(url) : await fetch(url);
  } catch {
    res = await fetch(url); // `next dev`: el archivo sale de /public
  }
  return res.ok ? res.arrayBuffer() : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!VIDEOS.has(name)) return new Response("No encontrado", { status: 404 });

  const data = await loadVideo(name, request.url);
  if (!data) return new Response("No encontrado", { status: 404 });

  const size = data.byteLength;
  const base = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  };

  const range = request.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (m[1] === "" && m[2] === "")) {
    return new Response(data, { status: 200, headers: { ...base, "Content-Length": String(size) } });
  }

  // "bytes=500-" (desde 500), "bytes=500-999" o "bytes=-500" (los últimos 500)
  let start = m[1] === "" ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  let end = m[1] === "" || m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  }
  start = Math.max(0, start);
  end = Math.max(start, end);

  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: { ...base, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}` },
  });
}
