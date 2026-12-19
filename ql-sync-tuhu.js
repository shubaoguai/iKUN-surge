// 途虎 Token 同步到青龙
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const QL = 'http://100.93.105.61:5700';
const auth = ($request.headers['Authorization'] || $request.headers['authorization'] || '').trim();
if (!auth) { $notification.post('青龙同步', '', '没抓到 Authorization'); $done({}); }
else {
  const value = JSON.stringify([auth]);
  $httpClient.get(`${QL}/open/auth/token?client_id=${args.client_id}&client_secret=${args.client_secret}`, (e, r, d) => {
    if (e) { $notification.post('青龙同步', '', '连青龙失败: ' + e); $done({}); return; }
    try {
      const token = JSON.parse(d).data.token;
      const h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      $httpClient.get({ url: `${QL}/open/envs?searchValue=TUHU_TOKEN`, headers: h }, (e2, r2, d2) => {
        const env = (JSON.parse(d2).data || []).find(x => x.name === 'TUHU_TOKEN');
        if (!env) { $notification.post('青龙同步', '', '没找到 TUHU_TOKEN 变量'); $done({}); return; }
        if (env.value === value) { $notification.post('青龙同步', '', 'Token 没变，无需同步'); $done({}); return; }
        $httpClient.put({ url: `${QL}/open/envs`, headers: h, body: JSON.stringify({ id: env.id, name: 'TUHU_TOKEN', value }) }, (e3, r3, d3) => {
          $notification.post('青龙同步', '', e3 ? '同步失败: ' + e3 : '途虎 Token 已同步到青龙');
          $done({});
        });
      });
    } catch (err) { $notification.post('青龙同步', '', '同步出错: ' + err + ' / ' + d); $done({}); }
  });
}
