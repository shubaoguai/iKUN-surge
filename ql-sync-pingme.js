// PingMe 凭证同步到青龙（经甲骨文中继）
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const url = $request.url || '';
const query = (url.split('?')[1] || '').split('#')[0];
const paramsRaw = {};
query.split('&').forEach(pair => {
  if (!pair) return;
  const idx = pair.indexOf('=');
  if (idx < 0) return;
  paramsRaw[pair.slice(0, idx)] = pair.slice(idx + 1);
});
if (!paramsRaw.sign) { $done({}); }
else {
  const cred = JSON.stringify({ headers: $request.headers || {}, paramsRaw });
  const stable = JSON.stringify(Object.keys(paramsRaw).filter(k => k !== 'sign' && k !== 'signDate').sort().map(k => k + '=' + paramsRaw[k]));
  const old = $persistentStore.read('pingme_cred_synced');
  if (old === stable) { $done({}); }
  else {
    $httpClient.post({
      url: 'http://168.110.30.90:5701/sync',
      headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
      body: JSON.stringify({ name: 'pingme_capture_v3', value: cred })
    }, (e, r, d) => {
      try {
        const msg = JSON.parse(d).msg;
        if (msg !== 'unchanged') {
          $persistentStore.write(stable, 'pingme_cred_synced');
          $notification.post('青龙同步', '', 'PingMe 凭证已同步到青龙');
        }
      } catch (err) { $notification.post('青龙同步', '', 'PingMe 同步失败: ' + (e || d)); }
      $done({});
    });
  }
}
