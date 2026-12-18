let body=$response.body;
try{
 let o=JSON.parse(body);
 if(o.configData){
  let c=JSON.parse(o.configData);
  ['adPlatform','adIntertitialShowType','adsConfig','adIntertitialDisplayedLimit','adSplashShowTypeWhenHotStart','adIntertitialDayDisplayedMaxCount','od_adsType','showMeBaiHeAdView'].forEach(k=>delete c[k]);
  o.configData=JSON.stringify(c);
  body=JSON.stringify(o);
 }
}catch(e){}
$done({body});
