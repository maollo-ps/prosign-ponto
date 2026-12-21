// PSView — guarda o app no celular para abrir mesmo sem internet (Meu ponto offline).
// Página: busca na rede e, sem sinal, usa a cópia guardada. Arquivos do app (/assets): cópia guardada primeiro.
// Dados do Supabase nunca passam por aqui (outro endereço).
const CACHE = "psview-app-v1";
const ESSENCIAIS = ["/", "/index.html", "/manifest.webmanifest", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // página do app: rede primeiro (pega a versão nova), sem sinal usa a guardada
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put("/index.html", cp)); return r; })
        .catch(() => caches.match("/index.html").then((r) => r || caches.match("/")))
    );
    return;
  }
  // arquivos com nome versionado (/assets/...): guardados primeiro
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })));
    return;
  }
  // demais (ícones, manifest): rede, e sem sinal a cópia
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; }).catch(() => caches.match(req)));
});
