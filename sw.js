// 오프라인에서도 앱 화면이 열리도록 기본 파일을 캐시합니다.
const CACHE = 'nneow-v100';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './cloud.js',
  './assets/vendor/firebase-app-compat.js',
  './assets/vendor/firebase-auth-compat.js',
  './assets/vendor/firebase-firestore-compat.js',
  './assets/vendor/firebase-messaging-compat.js',
  './assets/icons/cat.png',
  './assets/icons/cat-box.png',
  './assets/icons/link.png',
  './manifest.webmanifest',
  './assets/fonts/WantedSansVariable.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/favicon.png',
  './assets/icons/logo.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 휴대폰 갤러리에서 '공유 → nneow' 로 보낸 사진을 받아 앱으로 넘김
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const files = form.getAll('photos').filter((f) => f && typeof f !== 'string');
      await caches.delete('nneow-share');
      const c = await caches.open('nneow-share');
      for (let i = 0; i < files.length; i++) await c.put('shared/' + i, new Response(files[i], { headers: { 'content-type': files[i].type || 'image/jpeg' } }));
      await c.put('shared/meta', new Response(JSON.stringify({ count: files.length, at: Date.now() }), { headers: { 'content-type': 'application/json' } }));
      return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // 날씨 API 등은 그대로 네트워크
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});

/* 앱을 꺼도 오는 알림 (휴대폰 푸시): 제목 = 주요 알림, 내용 = 부가 설명 */
self.addEventListener('push', (e) => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch { p = { data: { title: 'nneow', body: e.data ? e.data.text() : '' } }; }
  const d = p.data || p.notification || p;
  const title = d.title || 'nneow';
  const ios = /iPhone|iPad|iPod/.test(self.navigator.userAgent);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    if (!ios && cs.some((c) => c.visibilityState === 'visible')) return; // 앱을 보고 있으면 앱 안 카드로
    return self.registration.showNotification(title, {
      body: d.body || '', icon: './assets/icons/icon-192.png', badge: './assets/icons/cat-box.png', tag: d.id || undefined,
      data: { id: d.id || '' }, actions: [{ action: 'ok', title: '확인' }, { action: 'no', title: '취소' }],
    });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (e.action === 'no') return; // 취소
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => 'focus' in x);
    if (c) return c.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
