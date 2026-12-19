// 途虎 Token 同步到青龙
// Surge http-request 脚本，pattern 匹配 api.tuhu.cn/User/GetInternalCenterInfo
// argument: client_id=xxx&client_secret=yyy
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const QL = 'http://100.93.105.61:5700';
const auth = ($request.headers['Authorization'] || $request.headers['authorization'] || '').trim();
if (!auth) { $done({}); }
else {
  const value = JSON.stringify([auth]);
  $httpClient.get(`${QL}/open/auth/token?client_id=${args.client_id}&client_secret=${args.client_secret}`, (e, r, d) => {
    try {
      const token = JSON.parse(d).data.token;
      const h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      $httpClient.get({ url: `${QL}/open/envs?searchValue=TUHU_TOKEN`, headers: h }, (e2, r2, d2) => {
        const env = (JSON.parse(d2).data || []).find(x => x.name === 'TUHU_TOKEN');
        if (!env) { $notification.post('青龙同步', '', '没找到 TUHU_TOKEN 变量'); $done({}); return; }
        if (env.value === value) { $done({}); return; }
        $httpClient.put({ url: `${QL}/open/envs`, headers: h, body: JSON.stringify({ id: env.id, name: 'TUHU_TOKEN', value }) }, (e3, r3, d3) => {
          $notification.post('青龙同步', '', e3 ? '途虎 Token 同步失败' : '途虎 Token 已同步到青龙');
          $done({});
        });
      });
    } catch (err) { $notification.post('青龙同步', '', '同步出错: ' + err); $done({}); }
  });
}
