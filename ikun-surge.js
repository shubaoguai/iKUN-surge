const url = $request.url.replace(/^https?:\/\/ikun\.114514999\.xyz/, 'http://localhost:5108');
const method = ($request.method || 'GET').toLowerCase();
const headers = Object.assign({}, $request.headers);
delete headers['Host']; delete headers['host'];
const opts = {url, headers, timeout: 30};
if ($request.body) opts.body = $request.body;
let tries = 0;
function go() {
  $httpClient[method](opts, (err, resp, data) => {
    if (err && tries++ < 2) return go();
    if (err) $done({response:{status:502,headers:{'Content-Type':'text/plain'},body:'bridge error: '+err}});
    else $done({response:{status:resp.status,headers:resp.headers,body:data}});
  });
}
go();
