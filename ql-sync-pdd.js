// 拼多多登录信息抓取 -> 直接同步青龙 PDD_DATA
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const host = 'https://m.pinduoduo.net';
const r = $request;
const api = /^https:\/\/api\.pinduoduo\.com\/api\//.test(r.url);
if (!api && !/^https:\/\/(?:m\.pinduoduo\.net|mobile\.yangkeduo\.com)\//.test(r.url)) { $done({}); }
else {
  const h = {};
  for (const k in r.headers) h[k.toLowerCase()] = String(r.headers[k] || '');
  const c = {};
  for (const entry of (h.cookie || '').split(';')) {
    const i = entry.indexOf('=');
    if (i > 0) c[entry.slice(0,i).trim()] = entry.slice(i+1).trim();
  }
  const id = (r.url.match(/[?&]pdduid=([1-9]\d*)(?:[&#]|$)/) || [])[1] || c.pdd_user_id;
  const uid = /^[1-9]\d*$/.test(id || '') ? id : '';
  const token = (h.accesstoken || '').trim() || (!api && c.PDDAccessToken) || '';
  let old = {};
  try { old = JSON.parse($persistentStore.read('pdd_synced_data') || '{}') || {}; } catch (e) {}
  const changed = uid && old.uid && uid !== old.uid;
  const s = changed ? {} : {...old};
  if (uid) s.uid = uid;
  if (token) s.token = token;
  if (!api && c.pdd_user_uin) s.uin = c.pdd_user_uin;
  if (!api && /iPhone|iPad|Android/i.test(h['user-agent'] || '')) s.ua = h['user-agent'];
  if ((h['anti-token'] || '').length >= 20) s.anti = h['anti-token'];
  if (h.referer && h.referer.startsWith(host + '/') && /xbrand_points_landing|tandy_vase/.test(h.referer)) s.page = h.referer;
  $persistentStore.write(JSON.stringify(s), 'pdd_synced_data');
  if (!s.uid || !s.token) { $done({}); }
  else {
    const value = JSON.stringify(s);
    const dedupe = s.uid + '|' + s.token;
    if ($persistentStore.read('pdd_synced') === dedupe) { $done({}); }
    else {
      $httpClient.post({
        url: 'http://168.110.30.90:5701/sync',
        headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
        body: JSON.stringify({ name: 'PDD_DATA', value })
      }, (e, resp, d) => {
        try {
          const msg = JSON.parse(d).msg;
          if (msg !== 'unchanged') {
            $persistentStore.write(dedupe, 'pdd_synced');
            $notification.post('青龙同步', '', '拼多多登录信息已同步到青龙');
          }
        } catch (err) { $notification.post('青龙同步', '', '拼多多同步失败: ' + (e || d)); }
        $done({});
      });
    }
  }
}
