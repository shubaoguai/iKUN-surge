// 顺丰凭证抓取 -> 直接同步青龙 SFEXPRESS_DATA
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
let body = null;
try { body = JSON.parse($request.body || 'null'); } catch (e) {}
if (!body || body.name !== 'mcs-mimp-web.sf-express.com') { $done({}); }
else {
  const headers = {};
  for (const k of Object.keys($request.headers || {})) {
    const lk = k.toLowerCase();
    if (['cookie','content-length','host','connection','accept-encoding'].includes(lk)) continue;
    headers[lk] = $request.headers[k];
  }
  if (!headers.token) { $done({}); }
  else {
    const ck = JSON.stringify({ url: $request.url, headers, body: $request.body });
    const lock = ($persistentStore.read('sfexpress_sync_lock') || '').split('\n');
    if ($persistentStore.read('sfexpress_synced') === ck ||
        (lock[0] === ck && Date.now() - Number(lock[1] || 0) < 60000)) { $done({}); }
    else {
      $persistentStore.write(ck + '\n' + Date.now(), 'sfexpress_sync_lock');
      $httpClient.post({
        url: 'http://168.110.30.90:5701/sync',
        headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
        body: JSON.stringify({ name: 'SFEXPRESS_DATA', value: ck })
      }, (e, r, d) => {
        try {
          const msg = JSON.parse(d).msg;
          $persistentStore.write(ck, 'sfexpress_synced');
          if (msg !== 'unchanged') {
            $notification.post('青龙同步', '', '顺丰凭证已同步到青龙');
          }
        } catch (err) {
          $persistentStore.write('', 'sfexpress_sync_lock');
          $notification.post('青龙同步', '', '顺丰同步失败: ' + (e || d));
        }
        $done({});
      });
    }
  }
}
