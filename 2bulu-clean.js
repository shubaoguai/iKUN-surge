let body = $response.body;
try {
  let obj = JSON.parse(body);
  const clean = o => {
    if (!o || typeof o !== 'object') return o;
    for (let k in o) {
      if (/ad|splash|banner|popup/i.test(k)) o[k] = Array.isArray(o[k]) ? [] : null;
      else clean(o[k]);
    }
    return o;
  };
  body = JSON.stringify(clean(obj));
} catch(e) {}
$done({body});
