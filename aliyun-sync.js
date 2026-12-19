// 阿里云社区 Cookie 抓取并同步青龙
const args = Object.fromEntries(($argument || '').split('&').map(s => s.split('=').map(decodeURIComponent)));
const cookie = ($request.headers['Cookie'] || $request.headers['cookie'] || '').trim();
if (!cookie) { $done({}); }
else {
  $httpClient.post({
    url: 'http://168.110.30.90:5701/sync',
    headers: { 'Content-Type': 'application/json', 'X-Secret': args.client_secret },
    body: JSON.stringify({ name: 'aliyunWeb_data', value: cookie })
  }, (e, r, d) => {
    try {
      const msg = JSON.parse(d).msg;
      if (msg !== 'unchanged') $notification.post('阿里云社区', '', 'Cookie 已同步到青龙');
    } catch (err) { $notification.post('阿里云社区', '', '同步失败: ' + (e || d)); }
    $done({});
  });
}
