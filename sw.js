const CACHE_NAME = 'rumbo-10k-v1';
const ARCHIVOS_BASE = [
  './',
  './index.html',
  './manifest.json',
  './icon-512.png'
];

// 1. Instalar: guarda los archivos principales en la memoria del dispositivo
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const archivo of ARCHIVOS_BASE) {
        try {
          await cache.add(archivo);
        } catch (err) {
          console.warn('No se pudo guardar en cache:', archivo);
        }
      }
    })
  );
  self.skipWaiting();
});

// 2. Activar: borra copias viejas si más adelante actualizas la versión
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(
        nombres
          .filter((nombre) => nombre !== CACHE_NAME)
          .map((nombre) => caches.delete(nombre))
      )
    )
  );
  self.clients.claim();
});

// 3. Interceptar peticiones: permite abrir la app sin internet
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Para la pantalla principal: intenta internet primero; si no hay señal, usa la copia guardada
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((respuesta) => {
          if (respuesta && respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
          }
          return respuesta;
        })
        .catch(() =>
          caches.match(event.request).then((res) => res || caches.match('./index.html'))
        )
    );
    return;
  }

  // Para el resto de archivos locales (manifest, ícono, etc.): usa primero la copia guardada
  event.respondWith(
    caches.match(event.request).then((cacheado) => {
      if (cacheado) return cacheado;
      return fetch(event.request).then((respuesta) => {
        if (respuesta && respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
        }
        return respuesta;
      });
    })
  );
});