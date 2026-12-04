// Retire the legacy operational worker on the CUSTOMER site's root only.
// The operational app and /operacional-staging/ have their own deployments/scopes.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('coffee1178-stable-')).map(key => caches.delete(key)));
    await self.registration.unregister();
  })());
});
// No fetch handler: menu, photos and orders use the network instead of an old shell.
