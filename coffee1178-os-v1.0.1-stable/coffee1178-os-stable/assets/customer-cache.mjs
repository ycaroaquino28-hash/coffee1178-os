// Ask only the retired root worker to update; leave all other scopes untouched.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(registrations => {
    for (const registration of registrations) {
      const worker = registration.active || registration.waiting || registration.installing;
      if (registration.scope === `${location.origin}/` && worker?.scriptURL === `${location.origin}/service-worker.js`) {
        registration.update().catch(() => {});
      }
    }
  }).catch(() => {});
}
