// NodeSeek Cookie 抓取 -> 直接同步青龙 NODESEEK_DATA
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const h = {};
for (const k in $request.headers) h[k.toLowerCase()] = String($request.headers[k] || '');
const cookie = h.cookie || '';
const value = JSON.stringify({ cookie, ua: h['user-agent'] || '' });
if (!cookie || $persistentStore.read('nodeseek_synced') === cookie) { $done({}); }
else {
  $httpClient.post({
    url: 'http://168.110.30.90:5701/sync',
    headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
    body: JSON.stringify({ name: 'NODESEEK_DATA', value })
  }, (e, resp, d) => {
    try {
      const msg = JSON.parse(d).msg;
      if (msg !== 'unchanged') {
        $persistentStore.write(cookie, 'nodeseek_synced');
        $notification.post('青龙同步', '', 'NodeSeek Cookie 已同步到青龙');
      }
    } catch (err) { $notification.post('青龙同步', '', 'NodeSeek 同步失败: ' + (e || d)); }
    $done({});
  });
}
