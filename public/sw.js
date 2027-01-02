// Shows alerts. It saves no pages, so it can never serve an old version of the app.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* An iPhone must show something for every alert, or it stops allowing them. */ }
  e.waitUntil(self.registration.showNotification(m.title || 'S&J Fitness', { body: m.body || 'Something new in your group', tag: m.id, data: { page: m.page }, icon: 'icon-512.png?v=2' }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const page = e.notification.data?.page || 'chat';
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.url.startsWith(self.registration.scope));
    if (!open) return self.clients.openWindow(`${self.registration.scope}?open=${encodeURIComponent(page)}`);
    open.postMessage({ open: page });
    return open.focus();
  })());
});
