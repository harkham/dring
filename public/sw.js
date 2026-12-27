// Shows the daily reminder, even when the app is closed. It keeps nothing offline: a call needs the network anyway.
self.addEventListener('push', (event) => {
  const { title, body } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: '/icon-192.png', tag: 'today' }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async ([open]) => {
      if (!open) return self.clients.openWindow('/');
      await open.focus();
      // Never pull someone out of a call.
      if (!new URL(open.url).pathname.startsWith('/calls/')) await open.navigate('/');
    }),
  );
});
