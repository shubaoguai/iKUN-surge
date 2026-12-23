// 夸克凭证抓取 -> BoxJS + 同步青龙
// BoxJS 键: @quark_cred.kps / @quark_cred.sign / @quark_cred.vcode（与途虎同款存法）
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
  const cred = { kps: params.kps, sign: params.sign, vcode: params.vcode };
  const oldKps = $persistentStore.read('@quark_cred.kps');
  $persistentStore.write(cred.kps, '@quark_cred.kps');
  $persistentStore.write(cred.sign, '@quark_cred.sign');
  $persistentStore.write(cred.vcode, '@quark_cred.vcode');
  $persistentStore.write(JSON.stringify(cred), 'quark_cred');
  const credStr = JSON.stringify(cred);
  if ($persistentStore.read('quark_cred_synced') === credStr) { $done({}); }
  else {
    $httpClient.post({
      url: 'http://168.110.30.90:5701/sync',
      headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
      body: JSON.stringify({ name: 'QUARK_CRED', value: credStr })
    }, (e, r, d) => {
      try {
        const msg = JSON.parse(d).msg;
        if (msg !== 'unchanged') {
          $persistentStore.write(credStr, 'quark_cred_synced');
          $notification.post('夸克网盘签到', '', oldKps === cred.kps ? '凭证已刷新并同步青龙' : '凭证已抓取存入 BoxJS 并同步青龙 ✅');
        }
      } catch (err) { $notification.post('夸克网盘签到', '', '同步青龙失败: ' + (e || d) + '（BoxJS 已存）'); }
      $done({});
    });
  }
}
