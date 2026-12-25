// 夸克凭证同步到青龙（经甲骨文中继）
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
function parseQuery(url) {
  const out = {};
  const q = url.indexOf('?');
  if (q < 0) return out;
  url.slice(q + 1).split('#')[0].split('&').forEach(p => {
    const eq = p.indexOf('=');
    if (eq < 0) return;
    let v = p.slice(eq + 1);
    try { v = decodeURIComponent(v); } catch (e) {}
    out[p.slice(0, eq)] = v;
  });
  return out;
}
const params = parseQuery($request.url || '');
if (!params.kps || !params.sign || !params.vcode) { $done({}); }
else {
  const cred = JSON.stringify({ kps: params.kps, sign: params.sign, vcode: params.vcode });
  const old = $persistentStore.read('quark_cred_synced');
  const lock = ($persistentStore.read('quark_sync_lock') || '').split('\n');
  if (old === cred || (lock[0] === cred && Date.now() - Number(lock[1] || 0) < 60000)) { $done({}); }
  else {
    $persistentStore.write(cred + '\n' + Date.now(), 'quark_sync_lock');
    $httpClient.post({
      url: 'http://168.110.30.90:5701/sync',
      headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
      body: JSON.stringify({ name: 'QUARK_CRED', value: cred })
    }, (e, r, d) => {
      try {
        const msg = JSON.parse(d).msg;
        $persistentStore.write(cred, 'quark_cred_synced');
        if (msg !== 'unchanged') {
          $notification.post('青龙同步', '', '夸克凭证已同步到青龙');
        }
      } catch (err) {
          $persistentStore.write('', 'quark_sync_lock');
          $notification.post('青龙同步', '', '夸克同步失败: ' + (e || d));
        }
      $done({});
    });
  }
}
