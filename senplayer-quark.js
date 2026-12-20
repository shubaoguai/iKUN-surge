// SenPlayer 夸克挂载（WebDAV 模拟）
// 原理与 Fileball 网盘挂载模块相同：Surge 脚本拦截一个假域名，
// 把播放器的请求翻译成夸克网盘接口。区别是 Fileball 走群晖
// FileStation 接口，SenPlayer 没有群晖入口，但有 WebDAV，
// 所以这里模拟 WebDAV（PROPFIND 列目录 / GET 播放）。
//
// Cookie 来源（二选一，都只留在手机本地）：
//   1. 模块参数 cookie
//   2. SenPlayer 里 WebDAV 的密码栏直接填夸克 Cookie
// 夸克接口与 Fileball 模块脚本（Servant9527/Surge）所用一致。

const HOST = "senquark.example.com";
const CK_KEY = "senquark-ck";
const CACHE_KEY = "senquark-cache";

function header(name) {
  const h = $request.headers || {};
  for (const k in h) if (k.toLowerCase() === name) return h[k];
  return "";
}

function b64decode(s) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", buf = 0, bits = 0;
  for (const c of s.replace(/=+$/, "")) {
    const v = chars.indexOf(c);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 0xff); }
  }
  return out;
}

function getCookie() {
  // 1) 模块参数
  let arg = "";
  try {
    const a = typeof $argument === "string" ? $argument : "";
    const i = a.indexOf("cookie=");
    if (i >= 0) arg = a.slice(i + 7).trim();
  } catch (e) {}
  if (arg && arg !== "夸克Cookie" && arg.length > 30) {
    const saved = $persistentStore.read(CK_KEY) || "";
    // 参数换了新 Cookie（__pus 不同）就覆盖本地保存的轮换值
    const pus = (arg.match(/__pus=([^;]+)/) || [])[1];
    const savedPus = (saved.match(/__pus=([^;]+)/) || [])[1];
    if (saved && pus && pus === savedPus) return saved;
    $persistentStore.write(arg, CK_KEY);
    return arg;
  }
  // 2) WebDAV 密码栏
  const auth = header("authorization");
  if (/^basic /i.test(auth)) {
    const decoded = b64decode(auth.slice(6).trim());
    const pw = decoded.slice(decoded.indexOf(":") + 1);
    if (pw && pw.length > 30) {
      const saved = $persistentStore.read(CK_KEY) || "";
      const pus = (pw.match(/__pus=([^;]+)/) || [])[1];
      const savedPus = (saved.match(/__pus=([^;]+)/) || [])[1];
      if (saved && pus && pus === savedPus) return saved;
      $persistentStore.write(pw, CK_KEY);
      return pw;
    }
  }
  // 3) 本地保存的
  return $persistentStore.read(CK_KEY) || "";
}

let cookie = getCookie();

function http(opts) {
  return new Promise((resolve, reject) => {
    const method = (opts.method || "get").toLowerCase();
    $httpClient[method](opts, (err, resp, data) => {
      // 夸克会轮换 __puus，存下来下次用
      try {
        const sc = resp && resp.headers && (resp.headers["Set-Cookie"] || resp.headers["set-cookie"]);
        if (sc) {
          const first = String(sc).split(";")[0];
          if (/^__puus=/.test(first) && cookie) {
            cookie = cookie.replace(/__puus=[^;]+/, first);
            $persistentStore.write(cookie, CK_KEY);
          }
        }
      } catch (e) {}
      if (err) return reject(err);
      resolve({ status: resp && resp.status, data });
    });
  });
}

async function listFolder(fid) {
  const items = [];
  let page = 1, pages = 1;
  while (page <= pages) {
    const url = "https://drive.quark.cn/1/clouddrive/file/sort?_fetch_total=1&_page=" + page +
      "&_size=100&fr=pc&pdir_fid=" + encodeURIComponent(fid) + "&pr=ucpro";
    const r = await http({ url, headers: { cookie, "content-type": "application/json" } });
    const j = JSON.parse(r.data);
    if (!j || !j.data || !Array.isArray(j.data.list)) {
      throw new Error("quark list failed: " + String(r.data).slice(0, 200));
    }
    if (page === 1 && j.metadata && j.metadata._total != null) {
      pages = Math.max(1, Math.ceil(parseInt(j.metadata._total, 10) / 100));
    }
    for (const e of j.data.list) {
      items.push({
        fid: e.fid,
        name: e.file_name,
        isdir: !e.file,
        size: e.size || 0,
        mtime: e.updated_at || e.created_at || 0,
      });
    }
    page++;
  }
  return items;
}

async function downloadUrl(fid) {
  const r = await http({
    method: "post",
    url: "http://drive.quark.cn/1/clouddrive/file/download?fr=pc&pr=ucpro",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ fids: [fid] }),
  });
  const j = JSON.parse(r.data);
  const u = j && j.data && j.data[0] && j.data[0].download_url;
  if (!u) throw new Error("quark download failed: " + String(r.data).slice(0, 200));
  return u.replace(/^https/, "http");
}

function loadCache() {
  try { return JSON.parse($persistentStore.read(CACHE_KEY) || "{}"); } catch (e) { return {}; }
}
function saveCache(cache) {
  const keys = Object.keys(cache);
  if (keys.length > 3000) {
    const trimmed = {};
    for (const k of keys.slice(-1500)) trimmed[k] = cache[k];
    cache = trimmed;
  }
  $persistentStore.write(JSON.stringify(cache), CACHE_KEY);
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function hrefOf(item) {
  return "/" + item.fid + "/" + encodeURIComponent(item.name) + (item.isdir ? "/" : "");
}

function responseXml(href, name, isdir, size, mtime) {
  let prop = "<D:displayname>" + esc(name) + "</D:displayname>";
  prop += isdir
    ? "<D:resourcetype><D:collection/></D:resourcetype>"
    : "<D:resourcetype/>";
  if (!isdir) prop += "<D:getcontentlength>" + (size || 0) + "</D:getcontentlength>";
  if (mtime) {
    const d = new Date(mtime > 1e12 ? mtime : mtime * 1000);
    if (!isNaN(d)) prop += "<D:getlastmodified>" + d.toUTCString() + "</D:getlastmodified>";
  }
  return "<D:response><D:href>" + esc(href) + "</D:href>" +
    "<D:propstat><D:prop>" + prop + "</D:prop>" +
    "<D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>";
}

function doneResponse(status, headers, body) {
  $done({ response: { status, headers: headers || {}, body: body || "" } });
}

(async () => {
  const method = ($request.method || "GET").toUpperCase();
  const url = new URL($request.url);
  const segments = url.pathname.split("/").filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch (e) { return s; }
  });
  const fid = segments.length && /^[0-9a-zA-Z_-]{8,}$/.test(segments[0]) ? segments[0] : "0";
  const isRoot = fid === "0";

  if (method === "OPTIONS") {
    return doneResponse(200, {
      DAV: "1, 2",
      Allow: "OPTIONS, PROPFIND, GET, HEAD",
      "Content-Length": "0",
    });
  }

  if (!cookie) {
    return doneResponse(401, {
      "WWW-Authenticate": 'Basic realm="senquark"',
      "Content-Type": "text/plain; charset=utf-8",
    }, "请在模块参数 cookie 里填夸克 Cookie，或把 Cookie 填进 SenPlayer 的 WebDAV 密码栏");
  }

  const cache = loadCache();

  if (method === "PROPFIND") {
    const depth = header("depth") || "1";
    const self = isRoot
      ? { fid: "0", name: "夸克网盘", isdir: true, size: 0, mtime: 0 }
      : cache[fid] || { fid, name: segments[1] || fid, isdir: true, size: 0, mtime: 0 };
    const selfHref = isRoot ? "/" : hrefOf(self);
    let xml = '<?xml version="1.0" encoding="utf-8"?>' +
      '<D:multistatus xmlns:D="DAV:">' +
      responseXml(selfHref, self.name, self.isdir, self.size, self.mtime);
    if (depth !== "0" && self.isdir) {
      const items = await listFolder(fid);
      for (const it of items) {
        cache[it.fid] = it;
        xml += responseXml(hrefOf(it), it.name, it.isdir, it.size, it.mtime);
      }
      saveCache(cache);
    }
    xml += "</D:multistatus>";
    return doneResponse(207, {
      "Content-Type": "application/xml; charset=utf-8",
      DAV: "1, 2",
    }, xml);
  }

  if (method === "HEAD") {
    const it = cache[fid];
    return doneResponse(200, {
      "Content-Type": "application/octet-stream",
      "Accept-Ranges": "bytes",
      ...(it && it.size ? { "Content-Length": String(it.size) } : {}),
    });
  }

  if (method === "GET") {
    if (isRoot) return doneResponse(200, { "Content-Type": "text/plain; charset=utf-8" }, "senquark ok");
    const u = await downloadUrl(fid);
    // 与 Fileball 模块一致：把请求改写到夸克直链，带 Cookie 和 Range，
    // 由 Surge 代发，播放器拿到的是直链内容，拖动进度靠 Range。
    const headers = { cookie, Referer: "https://pan.quark.cn/" };
    const range = header("range");
    if (range) headers.Range = range;
    return $done({ url: u, headers });
  }

  return doneResponse(405, { Allow: "OPTIONS, PROPFIND, GET, HEAD" });
})().catch((e) => {
  doneResponse(502, { "Content-Type": "text/plain; charset=utf-8" },
    "senquark error: " + (e && e.message ? e.message : String(e)));
});
