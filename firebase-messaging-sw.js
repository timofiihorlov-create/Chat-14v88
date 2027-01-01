// Показывает уведомления чата, даже когда он закрыт
self.addEventListener('install', () => self.skipWaiting());
// Язык приходит вместе с уведомлением
const english = (total, chats, name) => chats > 1 ? `${total} new messages in ${chats} chats!`
    : total > 1 ? `${total} new messages from ${name}!` : `New message in ${name}!`;
const plural = (n) => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'новых сообщения' : 'новых сообщений';

async function show(data) {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    // чат открыт на экране — уведомление не нужно
    if (data.type !== 'test' && windows.some(w => w.focused)) return;
    const options = { icon: 'icon-192.png', badge: 'badge-96.png', tag: data.type + data.key, renotify: true, data: {} };
    let title = data.title;
    if (data.type === 'message') {
        // все обычные сообщения собираются в одно уведомление
        options.tag = 'messages';
        const old = (await self.registration.getNotifications({ tag: 'messages' }))[0];
        const chats = old?.data?.chats || {};
        chats[data.key] = { name: data.chat, count: (chats[data.key]?.count || 0) + 1 };
        const list = Object.values(chats);
        const total = list.reduce((sum, c) => sum + c.count, 0);
        title = data.lang === 'en' ? english(total, list.length, list[0].name) : list.length > 1 ? `${total} ${plural(total)} в ${list.length} чатах!`
            : total > 1 ? `${total} ${plural(total)} из чата ${list[0].name}!`
            : `В чате ${list[0].name} новое сообщение!`;
        options.data.chats = chats;
        options.body = list.length > 1 ? list.map(c => c.name).join(', ') : data.body;
    } else {
        options.body = data.body || '';
        options.requireInteraction = data.type === 'call';
        if (data.type === 'call') options.vibrate = [400, 200, 400, 200, 400];
    }
    // режим сна: без звука и вибрации
    if (data.silent) {
        options.silent = true;
        options.requireInteraction = false;
        delete options.vibrate;
    }
    await self.registration.showNotification(title, options);
}

self.addEventListener('push', (event) => {
    const payload = event.data?.json();
    if (payload?.data) event.waitUntil(show(payload.data));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(list => list.length ? list[0].focus() : clients.openWindow('app.html')));
});
