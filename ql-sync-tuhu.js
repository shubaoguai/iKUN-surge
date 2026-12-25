// 途虎 Token 同步到青龙（经甲骨文中继）
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const auth = ($request.headers['Authorization'] || $request.headers['authorization'] || '').trim();
const lock = ($persistentStore.read('tuhu_sync_lock') || '').split('\n');
if (!auth || $persistentStore.read('tuhu_synced') === auth ||
    (lock[0] === auth && Date.now() - Number(lock[1] || 0) < 60000)) { $done({}); }
else {
  $persistentStore.write(auth + '\n' + Date.now(), 'tuhu_sync_lock');
  $httpClient.post({
    url: 'http://168.110.30.90:5701/sync',
    headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
    body: JSON.stringify({ name: 'TUHU_TOKEN', value: JSON.stringify([auth]) })
  }, (e, r, d) => {
    try {
      const msg = JSON.parse(d).msg;
      $persistentStore.write(auth, 'tuhu_synced');
      if (msg !== 'unchanged') $notification.post('青龙同步', '', '途虎 Token 已同步到青龙');
    } catch (err) {
      $persistentStore.write('', 'tuhu_sync_lock');
      $notification.post('青龙同步', '', '同步失败: ' + (e || d));
    }
    $done({});
  });
}
