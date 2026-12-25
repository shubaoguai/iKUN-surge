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
  // 消费券入口参数（上游 v1.2.0 rememberEntry 同法）：token 变化先清旧入口
  if (old.token && s.token && s.token !== old.token) { delete s.couponEntry; delete s.couponFrom; delete s.couponTag; }
  const couponPage = host + '/xbrand_special_sale.html';
  const couponIndex = host + '/proxy/api/api/brand-sega/special-sale-coupon/index';
  const param = (u, name) => {
    const piece = u.split('#')[0].split('?').slice(1).join('?').split('&').find(x => x.startsWith(name + '='));
    if (!piece) return '';
    try {
      const v = decodeURIComponent(piece.slice(name.length + 1));
      return v.length <= 2048 && !/[\x00-\x1f\x7f]/.test(v) ? v : '';
    } catch (e) { return ''; }
  };
  if (uid && uid === s.uid && s.token && (!token || token === s.token)) {
    const pageUrl = [r.url, h.referer || ''].find(u => u.startsWith(host + '/') &&
      (u.split(/[?#]/)[0] === couponPage || param(u, '__rp_name') === 'xbrand_special_sale'));
    if (pageUrl || r.url.split(/[?#]/)[0] === couponIndex) {
      const entry = pageUrl && param(pageUrl, 'encrypt_access_from');
      const source = pageUrl && param(pageUrl, 'access_from');
      if (entry) s.couponEntry = entry;
      if (source) s.couponFrom = source;
      const tag = h.etag || c.ETag || c.etag;
      if (tag && /^[\x21-\x7e]{1,512}$/.test(tag)) s.couponTag = tag;
    }
  }
  $persistentStore.write(JSON.stringify(s), 'pdd_synced_data');
  if (!s.uid || !s.token) { $done({}); }
  else {
    const value = JSON.stringify(s);
    const dedupe = [s.uid, s.token, s.couponEntry || '', s.couponFrom || ''].join('|');
    const lock = ($persistentStore.read('pdd_sync_lock') || '').split('\n');
    if ($persistentStore.read('pdd_synced') === dedupe ||
        (lock[0] === dedupe && Date.now() - Number(lock[1] || 0) < 60000)) { $done({}); }
    else {
      $persistentStore.write(dedupe + '\n' + Date.now(), 'pdd_sync_lock');
      $httpClient.post({
        url: 'http://168.110.30.90:5701/sync',
        headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
        body: JSON.stringify({ name: 'PDD_DATA', value })
      }, (e, resp, d) => {
        try {
          const msg = JSON.parse(d).msg;
          $persistentStore.write(dedupe, 'pdd_synced');
          if (msg !== 'unchanged') {
            $notification.post('青龙同步', '', s.couponEntry ? '拼多多登录信息+消费券入口已同步到青龙' : '拼多多登录信息已同步到青龙');
          }
        } catch (err) {
          $persistentStore.write('', 'pdd_sync_lock');
          $notification.post('青龙同步', '', '拼多多同步失败: ' + (e || d));
        }
        $done({});
      });
    }
  }
}
