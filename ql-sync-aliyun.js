// 阿里云社区 Cookie 抓取 -> 直接同步青龙 aliyunWeb_data
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const h = {};
for (const k in $request.headers) h[k.toLowerCase()] = String($request.headers[k] || '');
const cookie = h.cookie || '';
const lock = ($persistentStore.read('aliyun_sync_lock') || '').split('\n');
if (!cookie || $persistentStore.read('aliyun_synced') === cookie ||
    (lock[0] === cookie && Date.now() - Number(lock[1] || 0) < 60000)) { $done({}); }
else {
  $persistentStore.write(cookie + '\n' + Date.now(), 'aliyun_sync_lock');
  $httpClient.post({
    url: 'http://168.110.30.90:5701/sync',
    headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
    body: JSON.stringify({ name: 'aliyunWeb_data', value: cookie })
  }, (e, resp, d) => {
    try {
      const msg = JSON.parse(d).msg;
      $persistentStore.write(cookie, 'aliyun_synced');
      if (msg !== 'unchanged') {
        $notification.post('青龙同步', '', '阿里云 Cookie 已同步到青龙');
      }
    } catch (err) {
          $persistentStore.write('', 'aliyun_sync_lock');
          $notification.post('青龙同步', '', '阿里云同步失败: ' + (e || d));
        }
    $done({});
  });
}
