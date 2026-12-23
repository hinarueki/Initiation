// receives update notifications. It does not cache the game.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('The Initiation has been updated', { body: 'Open the game to see what changed.', icon: 'icon-192.png', tag: 'update' })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async open => {
    const game = open.find(c => c.url.startsWith(self.registration.scope));
    if (!game) return self.clients.openWindow(self.registration.scope);
    await game.focus();
    return game.navigate(self.registration.scope).catch(() => {}); // reload to pick up the new version
  }));
});
