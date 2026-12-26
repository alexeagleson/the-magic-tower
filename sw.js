// Service worker: keeps a copy of the whole game, so it opens without a connection.
// `pwa/build.sh` fills in the three values below for every release build.
const VERSION = "cab867d275587564";
const INDEX_SHA256 = "32f59079379211c12d4664a5a68cdd39b16ef83889daecd97b99e1d1a768e94b";
const FILES = ["PressStart2P-OFL.txt", "PressStart2P.ttf", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "style-690b54f27bd12d56.css", "web-bb22d69c4a465374_bg.wasm", "web-f776f394764298df.js"];

const PREFIX = "magic-tower-";
const CACHE = PREFIX + VERSION;

// Everything or nothing: if one download fails, the old version stays in use.
async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
  // Right after publishing, a server can still send the previous page, which would ask
  // for files that are not in this copy.
  const index = await (await cache.match("index.html")).arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", index));
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== INDEX_SHA256) {
    await caches.delete(CACHE);
    throw new Error("The new version is not fully published yet");
  }
  await self.skipWaiting();
}

async function activate() {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  }
  await self.clients.claim();
}

async function respond(request) {
  const cache = await caches.open(CACHE);
  const wanted = request.mode === "navigate" ? "index.html" : request;
  return (await cache.match(wanted)) ?? fetch(request);
}

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => event.waitUntil(activate()));
self.addEventListener("fetch", (event) => {
  if (event.request.method === "GET") event.respondWith(respond(event.request));
});
