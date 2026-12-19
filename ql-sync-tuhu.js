// 途虎 Token 同步到青龙（经甲骨文中继）
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const auth = ($request.headers['Authorization'] || $request.headers['authorization'] || '').trim();
if (!auth) { $done({}); }
else {
  $httpClient.post({
    url: 'http://168.110.30.90:5701/sync',
    headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
    body: JSON.stringify({ name: 'TUHU_TOKEN', value: JSON.stringify([auth]) })
  }, (e, r, d) => {
    try {
      const msg = JSON.parse(d).msg;
      $notification.post('青龙同步', '', msg === 'unchanged' ? 'Token 没变' : '途虎 Token 已同步到青龙');
    } catch (err) { $notification.post('青龙同步', '', '同步失败: ' + (e || d)); }
    $done({});
  });
}
