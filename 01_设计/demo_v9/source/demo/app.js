/* ==========================================================
   阿汐有渔 · 产品 Demo v7「汐光」主程序
   数据：两个 agent 的交付包（864 钓点 / 15 区域 / 19 证据 / 15 冲突 / 314 任务）
   ========================================================== */
const D=window.AXI_DATA, IMG=window.AXI_IMG;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const NOW=new Date(), MONTH=NOW.getMonth()+1, HOUR=NOW.getHours();
const APP={tab:'map',city:'全国',filter:'all',onlyOk:false,onlyBounty:false,points:1260,firsts:3,subs:[],sel:null,base:'dark'};

/* ---------- 数据预处理 ---------- */
const TASKS_BY=new Map();D.tasks.forEach(t=>{if(!TASKS_BY.has(t.tid))TASKS_BY.set(t.tid,[]);TASKS_BY.get(t.tid).push(t);});
const CONF_BY=new Map();D.conflicts.forEach(c=>CONF_BY.set(c.subject_id,c));
const EV=new Map();D.evidence.forEach(e=>EV.set(e.i,e));
const STYLE_GROUP={'台钓·手竿':'tai','淡水路亚':'lure','海水路亚':'lure','海钓·岸投':'cast','海钓·铁板':'boat','海钓·船钓放流':'boat','矶钓·前打':'rock','筏钓':'raft'};
const GLYPH={tai:'bobber',lure:'lure',cast:'cast',boat:'boat',rock:'rock',raft:'raft',pay:'coin'};
const PAY_RE=/垂钓园|黑坑|钓场|管理场|垂钓中心|垂钓塘|塘口/;
const STATE_TXT={official:'官方可钓',community:'钓友常钓',doubt:'位置存疑',closed:'禁渔期中',ban:'禁钓红线'};
const STATE_ICON={official:'shield',community:'users',doubt:'scan',closed:'lock',ban:'ban'};
const ZSTAT={official_confirmed:['官方划定','official'],ugc_corroborated:['多位钓友印证','community'],ugc_single_source:['单一钓友来源','doubt'],machine_only:['仅机器核过','mute']};
D.spots.forEach(s=>{
  s.pay=PAY_RE.test(s.n+s.no);
  s.groups=[...new Set(s.st.map(x=>STYLE_GROUP[x]).filter(Boolean))];
  s.glyph=s.pay?'coin':GLYPH[s.groups[0]||'tai'];
  s.tasks=TASKS_BY.get(s.i)||[];
  s.inBan=s.bm.includes(MONTH); s.inPeak=s.pm.includes(MONTH);
  s.farWater=(s.wv||'').includes('无水')||(s.wd!=null&&s.wd>800);
  s.state=s.cp==='B'?'ban':s.inBan?'closed':(s.tasks.some(t=>t.ty==='C4')||s.farWater)?'doubt':s.cp==='O'?'official':'community';
  s.bounty=s.tasks.filter(t=>t.tier==='P0'||t.tier==='P1').reduce((a,t)=>a+t.pts*(t.tier==='P0'?2:1),0);
  s.water=s.n.split('·')[0].replace(/\s*\[.*\]/,'');
});
D.zones.forEach(z=>{z.conf=CONF_BY.get(z.i);z.tasks=TASKS_BY.get(z.i)||[];z.ban=z.fee==='禁钓'||!z.st.length;
  z.bounty=z.tasks.reduce((a,t)=>a+t.pts*(t.tier==='P0'?2:1),0);});
const CITIES=(()=>{const m={};D.spots.forEach(s=>{(m[s.c]=m[s.c]||{n:0,la:0,lo:0,b:0,z:0});m[s.c].n++;m[s.c].la+=s.la;m[s.c].lo+=s.lo;if(s.bounty)m[s.c].b++;});
  D.zones.forEach(z=>{if(m[z.c]){m[z.c].z++;if(z.bounty)m[z.c].b++;}});
  Object.values(m).forEach(c=>{c.la/=c.n;c.lo/=c.n;});return m;})();
/* WGS-84 → GCJ-02（高德底图显示用；库内坐标保持 WGS-84）*/
function wgs2gcj(lat,lon){const a=6378245,ee=0.00669342162296594323,PI=Math.PI;if(lon<72.004||lon>137.8347||lat<0.8293||lat>55.8271)return[lat,lon];
  const tl=(x,y)=>{let r=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));r+=(20*Math.sin(6*x*PI)+20*Math.sin(2*x*PI))*2/3;r+=(20*Math.sin(y*PI)+40*Math.sin(y/3*PI))*2/3;r+=(160*Math.sin(y/12*PI)+320*Math.sin(y*PI/30))*2/3;return r;};
  const tn=(x,y)=>{let r=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));r+=(20*Math.sin(6*x*PI)+20*Math.sin(2*x*PI))*2/3;r+=(20*Math.sin(x*PI)+40*Math.sin(x/3*PI))*2/3;r+=(150*Math.sin(x/12*PI)+300*Math.sin(x/30*PI))*2/3;return r;};
  let dLat=tl(lon-105,lat-35),dLon=tn(lon-105,lat-35);const rad=lat/180*PI;let m=Math.sin(rad);m=1-ee*m*m;const sm=Math.sqrt(m);
  dLat=dLat*180/((a*(1-ee))/(m*sm)*PI);dLon=dLon*180/(a/sm*Math.cos(rad)*PI);return[lat+dLat,lon+dLon];}
APP.crs='gcj';
function P(o){return APP.crs==='gcj'?wgs2gcj(o.la,o.lo):[o.la,o.lo];}
const hash=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;};
const fmtM=m=>m>=1000?(m/1000).toFixed(1)+' 公里':Math.round(m)+' 米';
const dist=(a,b,c,d)=>{const R=6371e3,r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return Math.sqrt(x*x+y*y)*R;};
function toast(t,kind=''){const el=$('#toast');el.innerHTML=t;el.className='toast glass-strong on '+kind;clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),2200);}

/* ---------- Tabs ---------- */
function go(tab){APP.tab=tab;$$('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+tab));$$('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  if(tab==='wx')wxEnter();else WX.active=false;
  if(tab==='map')setTimeout(()=>MAP.invalidateSize(),50);
  if(tab==='me')renderMe();if(tab==='fam')renderFam();if(tab==='ai')aiEnter();closeSheet();}

/* ---------- Sheet ---------- */
function openSheet(html,opts={}){const sh=$('#sheet');sh.querySelector('.body').innerHTML=html;sh.classList.add('on');$('#scrim').classList.add('on');sh.querySelector('.body').scrollTop=0;$('#brief').classList.add('hide');}
function closeSheet(){$('#sheet').classList.remove('on');$('#scrim').classList.remove('on');if(APP.tab==='map')$('#brief').classList.remove('hide');if(APP.selMk){APP.selMk._icon&&APP.selMk._icon.querySelector('.pin')?.classList.remove('sel');APP.selMk=null;}}

/* ============================================================
   1. 钓点地图
   ============================================================ */
let MAP,CLUSTER,ZONE_LAYER,BASES={};
function pinHTML(s,label){const flag=s.state==='ban'?'':s.bounty?`<span class="flag bounty">+${s.bounty}</span>`:s.state==='closed'?`<span class="flag lock">禁</span>`:s.inPeak?`<span class="flag hot">旺</span>`:'';
  return `<div class="pin ${s.state}"><div class="head">${ic(s.state==='ban'?'ban':s.glyph)}</div><div class="tail"></div>${flag}${label?`<div class="lbl">${s.n.split('·').slice(-1)[0].replace(/\s*\[.*\]/,'').slice(0,10)}</div>`:''}</div>`;}
function mkIcon(s){return L.divIcon({className:'',html:pinHTML(s,true),iconSize:[30,38],iconAnchor:[15,38]});}
function clusterIcon(cl){const ms=cl.getAllChildMarkers();const cnt={official:0,community:0,doubt:0,closed:0,ban:0};let b=0;
  ms.forEach(m=>{cnt[m.options.spot.state]++;if(m.options.spot.bounty)b++;});const n=ms.length;let acc=0;
  const col={official:'#3BE8A0',community:'#2FD5FF',doubt:'#B49BFF',closed:'#FFB547',ban:'#FF4D6D'};
  const seg=Object.keys(cnt).filter(k=>cnt[k]).map(k=>{const a=acc/n*360;acc+=cnt[k];return `${col[k]} ${a}deg ${acc/n*360}deg`;}).join(',');
  const sz=n>60?60:n>20?54:48;
  return L.divIcon({className:'',iconSize:[sz,sz],html:`<div class="shoal" style="width:${sz}px;height:${sz}px"><div class="ring" style="background:conic-gradient(${seg})"></div><div class="core" style="width:${sz-14}px;height:${sz-14}px"><div style="text-align:center;line-height:1.05">${n}<small>钓位</small></div></div>${b?`<span class="bt">${b}悬</span>`:''}</div>`});}
function spotVisible(s){if(APP.filter!=='all'){if(APP.filter==='pay'){if(!s.pay)return false;}else if(APP.filter==='wild'){if(s.pay)return false;}else if(!s.groups.includes(APP.filter))return false;}
  if(APP.onlyOk&&(s.state==='ban'||s.state==='closed'))return false;if(APP.onlyBounty&&!s.bounty)return false;return true;}
function buildMarkers(){CLUSTER.clearLayers();const ms=[];D.spots.forEach(s=>{if(!spotVisible(s))return;const m=L.marker(P(s),{icon:mkIcon(s),spot:s,riseOnHover:true});
  m.on('click',()=>selectSpot(s,m));s.mk=m;ms.push(m);});CLUSTER.addLayers(ms);
  $('#cnt').textContent=ms.length;}
function initMap(){
  MAP=L.map('map',{zoomControl:false,attributionControl:true,worldCopyJump:false,minZoom:3,maxZoom:18,zoomSnap:.25}).setView([32.5,112.5],4.6);
  const esri='https://server.arcgisonline.com/ArcGIS/rest/services/';
  const gd=(st,host='webrd')=>`https://${host}0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=${st}&x={x}&y={y}&z={z}`;
  const gdOpt={subdomains:'1234',maxNativeZoom:18,maxZoom:18,attribution:'© 高德地图（演示）'};
  BASES.dark=L.layerGroup([L.tileLayer(gd(8),{...gdOpt,className:'gd-dark'})]);
  BASES.sat=L.layerGroup([L.tileLayer(gd(6,'webst'),{...gdOpt}),L.tileLayer(gd(8,'webst'),{...gdOpt,className:'gd-label'})]);
  BASES.esriDark=L.layerGroup([L.tileLayer(esri+'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:16,maxZoom:18,attribution:'Esri'}),L.tileLayer(esri+'Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:16,maxZoom:18})]);
  // tileerror 降级：高德瓦片连续失败 → 切 Esri（WGS-84），并按 WGS-84 重绘
  let errs=0;BASES.dark.eachLayer(l=>l.on('tileerror',()=>{if(++errs===6&&APP.crs==='gcj'){MAP.removeLayer(BASES.dark);BASES.dark=BASES.esriDark;BASES.dark.addTo(MAP);MAP.getContainer().classList.add('tint');APP.crs='wgs';buildMarkers();drawZones();toast('高德瓦片不可用，已降级 Esri 底图');}}));
  BASES.dark.addTo(MAP);
  // 禁钓斜纹图案
  ZONE_LAYER=L.layerGroup().addTo(MAP);
  CLUSTER=L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:z=>z<7?70:z<10?55:40,disableClusteringAtZoom:13,spiderfyOnMaxZoom:true,iconCreateFunction:clusterIcon,chunkedLoading:true});
  MAP.addLayer(CLUSTER);buildMarkers();drawZones();
  MAP.on('zoomend',()=>{MAP.getContainer().classList.toggle('nolabel',MAP.getZoom()<12);updateCityByView();});
  MAP.on('moveend',updateCityByView);MAP.getContainer().classList.add('nolabel');
  MAP.on('click',e=>{if(MAP.getZoom()>=11)askUnknown(e.latlng);});
}
function drawZones(){ZONE_LAYER.clearLayers();
  setTimeout(()=>{const svg=MAP.getPanes().overlayPane.querySelector('svg');if(svg&&!svg.querySelector('#hatch')){const d=document.createElementNS('http://www.w3.org/2000/svg','defs');
    d.innerHTML='<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgba(255,77,109,.10)"/><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,77,109,.55)" stroke-width="3"/></pattern>';svg.prepend(d);}
    $$('.zone-ban').forEach(p=>p.setAttribute('fill','url(#hatch)'));},400);
  D.zones.forEach(z=>{const [lab,cls]=ZSTAT[z.s]||['',''];const col=z.ban?'#FF4D6D':cls==='official'?'#3BE8A0':cls==='community'?'#2FD5FF':'#B49BFF';
    const zp=P(z);const c=L.circle(zp,{radius:z.r,color:col,weight:z.ban?2:1.6,opacity:.95,fillColor:col,fillOpacity:z.ban?.25:.16,dashArray:cls==='doubt'?'5 5':null,className:z.ban?'zone-ban':cls==='official'?'zone-official':''}).addTo(ZONE_LAYER);
    c.on('click',()=>openZone(z));
    if(z.conf){const ring=L.circle(zp,{radius:z.r*1.12,color:'#FFD166',weight:2,fill:false,className:'zone-conflict',interactive:false}).addTo(ZONE_LAYER);}
    L.circleMarker(zp,{radius:3,color:'#fff',weight:1,fillColor:col,fillOpacity:1,interactive:false}).addTo(ZONE_LAYER);
    if(z.bounty||z.conf){const top=L.latLng(zp[0]+z.r/111320*1.02,zp[1]);
      const m=L.marker(top,{icon:L.divIcon({className:'',iconSize:[44,50],iconAnchor:[22,48],html:`<div class="bounty"><div class="hex">${z.conf&&z.conf.type==='boundary'?'打架':'悬赏'}<small>+${z.bounty||25}</small></div></div>`}),zIndexOffset:900}).addTo(ZONE_LAYER);
      m.on('click',()=>openZone(z,true));}
  });}
function updateCityByView(){const c=MAP.getCenter();if(MAP.getZoom()<8){APP.city='全国';}else{let best=null,bd=1e12;for(const [k,v] of Object.entries(CITIES)){const d=dist(c.lat,c.lng,v.la,v.lo);if(d<bd){bd=d;best=k;}}APP.city=best;}
  $('#cityName').textContent=APP.city;renderBrief();}
function flyCity(name){closeSheet();if(name==='全国'){MAP.flyTo([32.5,112.5],4.6,{duration:1.2});return;}const c=CITIES[name];
  const pts=D.spots.filter(s=>s.c===name).map(P);D.zones.filter(z=>z.c===name).forEach(z=>pts.push(P(z)));
  MAP.flyToBounds(L.latLngBounds(pts).pad(.15),{duration:1.3,maxZoom:12});}
function setFilter(f){APP.filter=f;$$('#chips [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===f));buildMarkers();}
function toggle(k){APP[k]=!APP[k];$('#chips [data-t="'+k+'"]').classList.toggle('on',APP[k]);buildMarkers();}
function switchBase(){MAP.removeLayer(BASES[APP.base]);APP.base=APP.base==='dark'?'sat':'dark';BASES[APP.base].addTo(MAP);MAP.getContainer().classList.toggle('tint',APP.base==='dark');toast(APP.base==='sat'?'卫星影像：看清水线、钓台和停车位':'暗夜底图：钓点信息优先');}

/* —— AI 简报条：随视野变化 —— */
function renderBrief(){let html;
  if(APP.city==='全国'){const b=D.spots.filter(s=>s.bounty).length+D.zones.filter(z=>z.bounty).length;
    html=`<span class="ai-tag">${ic('spark','s14')} 阿汐</span><br>全国 <b>${D.meta.cities} 城 ${D.meta.spots} 个钓位</b>已上图，${D.spots.filter(s=>s.inPeak&&s.state!=='ban'&&s.state!=='closed').length} 个当季旺口。<span class="g">${b} 处悬赏</span>等你去现场作证。`;}
  else{const ss=D.spots.filter(s=>s.c===APP.city);const ok=ss.filter(s=>s.state==='official'||s.state==='community').length,cl=ss.filter(s=>s.state==='closed').length,bn=ss.filter(s=>s.state==='ban').length;
    const b=ss.filter(s=>s.bounty).length+D.zones.filter(z=>z.c===APP.city&&z.bounty).length;
    html=`<span class="ai-tag">${ic('spark','s14')} 阿汐 · ${APP.city}</span><br><b>${ok} 个能去</b> · ${cl?cl+' 个禁渔期 · ':''}${bn} 处红线别碰。${b?`<span class="g">附近 ${b} 个悬赏</span>`:'这片还没有悬赏'}`;}
  $('#briefT').innerHTML=html;}

/* —— 钓点详情 —— */
async function pointWx(la,lo){try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation&wind_speed_unit=ms&past_hours=6&forecast_hours=24&timezone=Asia%2FShanghai`);const j=await r.json();
  const h=j.hourly,i=6;const fi=[];for(let k=6;k<h.time.length;k++){fi.push([h.time[k].slice(11,16),WXfi(h,k)]);}
  return {t:h.temperature_2m[i],w:h.wind_speed_10m[i],d:h.wind_direction_10m[i],p:h.pressure_msl[i],dp:h.pressure_msl[i]-h.pressure_msl[0],fi};}catch(e){return null;}}
function WXfi(h,k){const hr=+h.time[k].slice(11,13);return WX.fishIndex(h.pressure_msl[k],h.pressure_msl[Math.max(0,k-6)],h.wind_speed_10m[k],h.temperature_2m[k],h.precipitation[k],hr);}
function fishRate(score){const n=Math.max(1,Math.round(score/20));return `<span class="fishrate">${[1,2,3,4,5].map(i=>`<span class="${i<=n?'on':'off'}">${ic('fish','s16')}</span>`).join('')}</span>`;}
function monthsStrip(s){return `<div class="months">${Array.from({length:12},(_,i)=>{const m=i+1;const c=s.bm.includes(m)?'bn':s.pm.includes(m)?'pk':'';return `<i class="${c} ${m===MONTH?'now':''}">${m}</i>`;}).join('')}</div>
  <div class="row" style="gap:12px;margin-top:6px;font-size:10.5px;color:var(--ink-3)"><span class="row" style="gap:4px"><i style="width:10px;height:10px;border-radius:3px;background:rgba(255,122,61,.4)"></i>旺季</span><span class="row" style="gap:4px"><i style="width:10px;height:10px;border-radius:3px;background:repeating-linear-gradient(45deg,rgba(255,181,71,.6) 0 2px,transparent 2px 4px)"></i>禁渔</span><span>框 = 本月</span></div>`;}
function waterLine(s){const v=s.wv||'未核查';const good=/水面|水边|≤300/.test(v);return `<span class="row" style="gap:5px;font-size:11.5px;color:${good?'var(--s-official)':'var(--s-doubt)'}">${ic(good?'check':'scan','s14')}卫星核查：${v}</span>`;}
function selectSpot(s,m){APP.sel=s;if(APP.selMk&&APP.selMk._icon)APP.selMk._icon.querySelector('.pin')?.classList.remove('sel');APP.selMk=m;m&&m._icon&&m._icon.querySelector('.pin')?.classList.add('sel');
  if(MAP.getZoom()<12){const p=P(s);MAP.flyTo([p[0]-0.004,p[1]],Math.max(MAP.getZoom(),13),{duration:.8});}openSpot(s);}
function openSpot(s){const st=s.state;const fish=s.f.split(/[、,，]/).filter(Boolean).slice(0,6);
  const topTask=s.tasks.slice().sort((a,b)=>b.pr-a.pr)[0];
  const html=`
  <div class="row wrap" style="gap:6px;margin-top:4px"><span class="badge ${st}">${ic(STATE_ICON[st],'s14')}${STATE_TXT[st]}</span>
    ${s.inPeak&&st!=='ban'&&st!=='closed'?`<span class="badge" style="--c:var(--coral)">${ic('flame','s14')}当季旺口</span>`:''}
    ${s.pay?`<span class="badge mute">${ic('coin','s14')}付费钓场</span>`:`<span class="badge mute">野钓</span>`}
    <span class="badge mute">${s.c}</span></div>
  <div class="h-title">${s.n}</div>
  ${waterLine(s)}
  ${st==='ban'?`<div class="alert ban sec">${ic('ban','s18')}<div><b>禁钓红线 · 别下竿</b><br>${s.no}<br><span style="opacity:.75">依据：${s.src}</span><br>阿汐不为红线区提供导航。</div></div>`:''}
  ${st==='closed'?`<div class="alert closed sec">${ic('lock','s18')}<div><b>本月在禁渔期（${s.bm.join('、')} 月）</b><br>禁渔期内天然水域禁止垂钓或仅限一人一竿一钩，以当地渔政公告为准。</div></div>`:''}
  ${topTask?`<div class="alert gold sec" onclick="openTask('${topTask.id}')" style="cursor:pointer">${ic('bounty','s18')}<div style="flex:1"><b>悬赏 +${topTask.pts*(topTask.tier==='P0'?2:1)} · ${topTask.q}</b><br>${topTask.note||'到过这里的钓友，点一下就能帮大家避坑'}</div>${ic('right','s16')}</div>`:''}
  ${st!=='ban'?`<div class="sec card" id="spotWx"><div class="row" style="justify-content:space-between"><div><div style="font-size:11px;color:var(--ink-3);font-weight:700">今日鱼口 · 阿汐预估</div><div class="row" style="margin-top:4px"><span id="fr">${fishRate(60)}</span><b id="frl" style="font-size:15px">计算中…</b></div></div><button class="btn sm ghost" onclick="openWxAt(${s.la},${s.lo})">${ic('wind','s16')}看天</button></div>
    <div class="grid3" style="margin-top:10px"><div class="kpi"><div class="v num" id="kw">--</div><div class="k">${ic('wind','s14')}风</div></div><div class="kpi"><div class="v num" id="kp">--</div><div class="k">${ic('gauge','s14')}气压 6h</div></div><div class="kpi"><div class="v num" id="kt">--</div><div class="k">${ic('thermo','s14')}气温</div></div></div>
    <div style="font-size:11.5px;color:var(--ink-2);margin-top:8px" id="kwin"></div></div>`:''}
  <div class="sec"><div class="sec-h">打什么鱼 <small>${s.st.join(' · ')}</small></div><div class="row wrap" style="gap:6px">${fish.map(f=>`<span class="fishchip">${ic('fish','s14')}${f}</span>`).join('')}</div></div>
  <div class="sec"><div class="sec-h">全年鱼情 <small>${MONTH} 月</small></div>${monthsStrip(s)}</div>
  <div class="sec card" style="background:rgba(155,140,255,.07);border-color:rgba(155,140,255,.25)"><div class="row" style="gap:8px;margin-bottom:6px"><div class="orb" style="width:26px;height:26px"><img src="${IMG.axi}"></div><span class="ai-tag">阿汐说钓位</span></div><div class="sub" style="color:var(--ink)">${s.no}</div></div>
  <div class="sec"><div class="sec-h">信息从哪来 <small>诚实标注</small></div><div class="card sub">${ic('doc','s14')} ${s.src}<br><span style="color:var(--ink-3)">${s.cp==='O'?'含官方公告依据':s.cp==='B'?'官方红线依据':'AI 汇总的钓友经验，尚无官方背书'} · 内部体检 ${s.g||'-'} 级 · 坐标 WGS84，需实地复核</span></div></div>
  <div class="sec"><div class="sec-h">你到过这里吗？<small>点一下就算数 +10</small></div>
    <div class="grid3"><button class="btn ghost sm" style="height:54px;flex-direction:column;gap:2px" onclick="quickVote('${s.i}','能钓')">${ic('check','s18')}能钓</button><button class="btn ghost sm" style="height:54px;flex-direction:column;gap:2px" onclick="quickVote('${s.i}','禁钓')">${ic('ban','s18')}禁钓了</button><button class="btn ghost sm" style="height:54px;flex-direction:column;gap:2px" onclick="quickVote('${s.i}','位置不对')">${ic('pin','s18')}位置不对</button></div></div>
  <div class="sec row" style="gap:8px">${st!=='ban'?`<button class="btn pri" style="flex:1" onclick="toast('已唤起导航（实机调用高德/腾讯 SDK，坐标转 GCJ-02）')">${ic('nav','s18')}导航去钓</button>`:`<button class="btn ghost" style="flex:1" disabled>${ic('ban','s18')}红线区不导航</button>`}
    <button class="btn ghost" style="width:56px" onclick="openChannel('${s.c}|${s.water}')">${ic('hash','s18')}</button><button class="btn ghost" style="width:56px" onclick="askAxiAbout('${s.i}')">${ic('spark','s18')}</button></div>`;
  openSheet(html);
  if(st!=='ban')pointWx(s.la,s.lo).then(w=>{if(!w||APP.sel!==s)return;const best=w.fi.slice().sort((a,b)=>b[1]-a[1])[0];let sc=w.fi[0][1];if(s.inPeak)sc=Math.min(100,sc+8);if(st==='closed')sc=0;
    $('#fr').innerHTML=fishRate(st==='closed'?0:sc);$('#frl').textContent=st==='closed'?'禁渔期':WX.fishLabel(sc);$('#kw').innerHTML=`${WX.dir8(w.d)} ${WX.beaufort(w.w)}<small style="font-size:11px">级</small>`;
    $('#kp').innerHTML=`${w.dp>=0?'+':''}${w.dp.toFixed(1)}`;$('#kt').innerHTML=`${Math.round(w.t)}°`;
    $('#kwin').innerHTML=`${ic('clock','s14')} 未来 24h 最佳窗口 <b style="color:var(--tide)">${best[0]} 前后</b> · ${w.dp<-1.5?'气压在掉，先闹后停':'气压'+(w.dp>1?'稳升，口会越来越好':'平稳')}`;});}
function quickVote(id,ans){addPoints(10,'现场反馈');APP.subs.unshift({t:'刚刚',n:D.spots.find(s=>s.i===id).n,a:ans,p:10});toast(`${ic('check','s16')} 已记录「${ans}」+10 · 再有 1 位钓友一致即生效`);}
function addPoints(n){APP.points+=n;}

/* —— 区域详情（面，不是点）—— */
function relTxt(r){return r>=.85?'高（官方全文）':r>=.65?'较高（论坛实录）':r>=.55?'中（公众号/头条）':'偏低（仅摘要/短视频）';}
function openZone(z,toConflict){const [lab,cls]=ZSTAT[z.s]||['未知','mute'];const evs=z.ev.map(i=>EV.get(i)).filter(Boolean);const c=z.conf;
  if(MAP.getZoom()<12){const p=P(z);MAP.flyTo([p[0]-0.006,p[1]],13.2,{duration:.8});}
  const conflictHTML=c?renderPK(z,c):'';
  const html=`
  <div class="row wrap" style="gap:6px;margin-top:4px"><span class="badge ${z.ban?'ban':cls}">${ic(z.ban?'ban':cls==='official'?'shield':cls==='community'?'users':'scan','s14')}${z.ban?'官方禁钓区':lab}</span><span class="badge mute">${z.c} · ${z.wb}</span><span class="badge mute">${{circle:'圆形范围',shoreline_arc_pending:'岸线范围·待画'}[z.gt]||z.gt}</span></div>
  <div class="h-title">${z.n}</div>
  <div class="sub">${z.ban?'整片范围禁止垂钓':`这是一片<b style="color:var(--ink)">约 ${fmtM(z.r)} 半径</b>的可钓范围，中心点只是代表位置——在范围内找钓位即可`}</div>
  ${conflictHTML}
  <div class="grid2 sec"><div class="kpi"><div class="v" style="font-size:14px">${z.fee}</div><div class="k">${ic('coin','s14')}收费</div></div><div class="kpi"><div class="v" style="font-size:14px">${z.bank}</div><div class="k">${ic('map','s14')}岸别</div></div></div>
  <div class="card sec sub">${ic('route','s14')} 怎么去：${z.acc}${z.note?`<br>${ic('info','s14')} ${z.note}`:''}</div>
  ${z.st.length?`<div class="sec"><div class="sec-h">钓法</div><div class="row wrap" style="gap:6px">${z.st.map(x=>`<span class="fishchip">${ic(GLYPH[STYLE_GROUP[x]]||'bobber','s14')}${x}</span>`).join('')}</div></div>`:''}
  <div class="sec"><div class="sec-h">依据 ${evs.length} 条 <small>原文摘录 · 可追溯</small></div>${evs.map(e=>`<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><span class="badge mute">${e.p}</span><span style="font-size:11px;color:var(--ink-3)">可靠度 ${relTxt(e.rl)}</span></div><div class="sub" style="margin-top:6px;color:var(--ink)">“${e.x.slice(0,110)}${e.x.length>110?'…':''}”</div><div class="row wrap" style="gap:4px;margin-top:6px">${e.cl.map(x=>`<span style="font-size:10.5px;color:var(--ink-3)">#${x}</span>`).join('')}</div><a href="${e.u}" target="_blank" style="font-size:11px;color:var(--tide);text-decoration:none">查看原文 ›</a></div>`).join('')}</div>
  ${z.ban?`<button class="btn ghost sec" style="width:100%" disabled>${ic('ban','s18')}禁钓区不提供“去这里钓”</button>`:`<div class="row sec" style="gap:8px"><button class="btn gold" style="flex:1" onclick="openTask('${(z.tasks[0]||{}).id||''}','${z.i}')">${ic('bounty','s18')}去现场作证 +${z.bounty||25}</button><button class="btn ghost" style="width:56px" onclick="toast('已唤起导航')">${ic('nav','s18')}</button></div>`}`;
  openSheet(html);if(toConflict)setTimeout(()=>{const el=$('#pk');el&&el.scrollIntoView({behavior:'smooth',block:'start'});},350);}
function renderPK(z,c){const a=c.side_a,b=c.side_b;const isB=c.type==='boundary';
  const aw=(a.evidence||[]).length,bw=b.evidence?b.evidence.length:1;const pa=Math.round(aw/(aw+bw)*100)||50;
  return `<div class="pk sec" id="pk"><div class="row" style="justify-content:space-between"><b style="font-size:14px;display:flex;gap:6px;align-items:center;color:var(--s-bounty)">${ic('alert','s16')}说法打架 · 还没有结论</b><span class="badge gold">+${(z.bounty||25)}×首证</span></div>
    <div class="sub" style="margin-top:4px">${isB?'官方划的红线和网上的推荐打架了——去错了可能被罚。':'钓友说的位置和阿汐收录的钓点对不上，到底哪边对？'}</div>
    <div class="pk-side sec"><div class="s"><div class="who">${ic('users','s14')} ${isB?'官方说':'钓友说'}</div>${a.claim}<br><span style="color:var(--ink-3);font-size:11px">${aw} 条依据${a.note?' · '+a.note:''}</span></div><div class="vs">VS</div>
      <div class="s"><div class="who">${ic(isB?'users':'map','s14')} ${isB?'小红书说':b.source?b.source+'说':'阿汐收录'}</div>${b.claim}<br><span style="color:var(--ink-3);font-size:11px">${b.note||'864 点数据中最近的点不在这片范围'}</span></div></div>
    <div class="pk-bar"><div class="a" style="width:${pa}%"></div><div class="b" style="width:${100-pa}%"></div></div>
    <div class="row" style="justify-content:space-between;font-size:11px;color:var(--ink-3)"><span>证据权重 ${pa}%</span><span>到场作证 0 人 · 首证者署名</span><span>${100-pa}%</span></div></div>`;}

/* —— 悬赏作答（零打字）—— */
const OPT_ICON=t=>/对|能钓|正确|成立|有水|作证/.test(t)?'check':/禁|错|不存在|干涸/.test(t)?'ban':/位置|坐标|画|别处|大|小/.test(t)?'pin':'info';
function openTask(id,zid){let t=D.tasks.find(x=>x.id===id);const z=zid?D.zones.find(x=>x.i===zid):t&&t.k==='zone'?D.zones.find(x=>x.i===t.tid):null;
  if(!t){t={id:'TZ',tier:'P2',q:'这里能钓吗？',op:['能钓','禁钓','位置不对','不确定'],pts:20,tn:z?z.n:'',ty:'C5'};}
  const mult=t.tier==='P0'?2:1,pts=t.pts*mult;APP.curTask={t,pts,ans:null,photo:false};
  const tierTxt={P0:'头号悬赏',P1:'附近悬赏',P2:'日常小任务'}[t.tier];
  openSheet(`<div class="alert gold" style="margin-top:6px">${ic('bounty','s24')}<div style="flex:1"><b style="font-size:15px">悬赏令 · ${tierTxt}</b><br>${t.tn}</div><div style="text-align:right"><div class="num" style="font-size:26px;font-weight:900;background:var(--g-gold);-webkit-background-clip:text;background-clip:text;color:transparent">+${pts}</div><div style="font-size:10px">${mult>1?'双倍积分':'积分'}</div></div></div>
   <div class="h-title" style="margin-top:14px;font-size:19px">${t.q}</div>
   <div class="sub">${t.note||'不用打字，选一个就行。在现场提交权重更高。'}</div>
   <div class="answer sec">${t.op.map((o,i)=>`<button class="ans" data-i="${i}" onclick="pickAns(${i})"><span class="ai" style="background:rgba(255,255,255,.06)">${ic(OPT_ICON(o),'s18')}</span><span>${o}<small>${['我在现场看到的','亲测过','',''][i]||''}</small></span></button>`).join('')}</div>
   <div class="card sec row" style="justify-content:space-between"><div class="row">${ic('camera','s18')}<div><div style="font-weight:700;font-size:13px">拍一张（自动带 GPS）</div><div style="font-size:11px;color:var(--ink-3)">权重 ×1.5 · 校准官+照片可直接定论</div></div></div><button class="switch" id="ph" onclick="this.classList.toggle('on');APP.curTask.photo=this.classList.contains('on')"></button></div>
   <div class="card sec row" style="gap:8px">${ic('locate','s18')}<div style="font-size:11.5px;color:var(--ink-2)">GPS 校验：200 米内 ×1.0 · 2 公里内 ×0.6 · 不在现场 ×0.2<br><span style="color:var(--ink-3)">演示中按“在现场”计算</span></div></div>
   <button class="btn gold sec" id="subBtn" style="width:100%" disabled onclick="submitTask()">${ic('flag','s18')}提交作证</button>`);}
function pickAns(i){APP.curTask.ans=i;$$('.ans').forEach(b=>b.classList.toggle('sel',+b.dataset.i===i));$('#subBtn').disabled=false;}
function submitTask(){const {t,pts,ans,photo}=APP.curTask;const total=Math.round(pts*(photo?1.5:1));addPoints(total);APP.firsts++;
  APP.subs.unshift({t:'刚刚',n:t.tn,a:t.op[ans],p:total});
  const z=t.k==='zone'?D.zones.find(x=>x.i===t.tid):null;const cf=z?z.cf:.5,nf=Math.min(.95,cf+(photo?.15:.1));
  const nearby=D.tasks.filter(x=>x.c===t.c&&x.id!==t.id&&x.q_in==='queue').sort((a,b)=>b.pr-a.pr).slice(0,2);
  openSheet(`<div class="confetti">${Array.from({length:36},(_,i)=>`<i style="left:${Math.random()*100}%;background:${['#FFD166','#2FD5FF','#FF7A3D','#3DF2D0','#9B8CFF'][i%5]};animation-delay:${Math.random()*.5}s"></i>`).join('')}</div>
   <div class="celebrate"><div style="font-size:12px;color:var(--ink-3);font-weight:700;margin-top:10px">作证成功 · 你是这里的</div><div style="font-size:22px;font-weight:900;margin:2px 0 8px">首位证人</div><div class="big">+${total}</div><div style="font-size:12px;color:var(--ink-2)">积分已到账 · 总计 <b class="num">${APP.points}</b></div></div>
   <div class="card sec"><div class="row" style="justify-content:space-between;font-size:12px"><b>这片的可信度</b><span class="num">${Math.round(cf*100)} → <b style="color:var(--s-bounty)">${Math.round(nf*100)}</b></span></div><div class="meter" style="margin-top:8px"><i id="mt" style="width:${cf*100}%"></i></div>
     <div style="font-size:11.5px;color:var(--ink-2);margin-top:8px">${ic('users','s14')} 再有 <b>1 位钓友</b>说法一致，状态就会改写（双人复核）。说法相反会升级为“打架”，不会强行选边。</div></div>
   <div class="card sec row" style="gap:10px">${ic('crown','s24')}<div style="font-size:12px;line-height:1.55"><b>首证署名已预留</b><br>结论成立后，钓点卡片会显示「由 @你 首证」，本频道连续首证 3 次成为<b style="color:var(--s-bounty)">守塘人</b>。</div></div>
   ${nearby.length?`<div class="sec"><div class="sec-h">顺路还有 <small>${t.c}</small></div>${nearby.map(x=>`<div class="mini-spot" onclick="openTask('${x.id}')"><span style="color:var(--s-bounty)">${ic('bounty','s24')}</span><div style="flex:1"><div class="n">${x.tn}</div><div class="m">${x.q}</div></div><b class="num" style="color:var(--s-bounty)">+${x.pts*(x.tier==='P0'?2:1)}</b></div>`).join('<div style="height:6px"></div>')}</div>`:''}
   <button class="btn pri sec" style="width:100%" onclick="closeSheet()">好的</button>`);
  setTimeout(()=>{const m=$('#mt');if(m){m.classList.add('gain');m.style.width=nf*100+'%';}},200);}

/* —— 点空白：这是钓点吗？—— */
function askUnknown(ll){let best=null,bd=1e12;D.spots.forEach(s=>{const p=P(s);const d=dist(ll.lat,ll.lng,p[0],p[1]);if(d<bd){bd=d;best=s;}});
  if(bd<250)return;openSheet(`<div class="h-title">这里是钓点吗？</div><div class="sub">${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)} · 最近的已收录钓位「${best.n}」在 ${fmtM(bd)} 外</div>
   <div class="answer sec"><button class="ans" onclick="newSpot()"><span class="ai" style="background:rgba(59,232,160,.12);color:var(--s-official)">${ic('plus','s18')}</span><span>是，我在这钓过<small>插旗新钓点 · 首证 +50</small></span></button>
   <button class="ans" onclick="newSpot(1)"><span class="ai" style="background:rgba(255,77,109,.12);color:var(--s-ban)">${ic('ban','s18')}</span><span>这里禁钓<small>标红线 · 帮新手避坑 +30</small></span></button>
   <button class="ans" onclick="closeSheet()"><span class="ai" style="background:rgba(255,255,255,.06)">${ic('x','s18')}</span><span>不是，点错了</span></button></div>`);}
function newSpot(ban){addPoints(ban?30:50);closeSheet();toast(`${ic('flag','s16')} 已插旗，进入待复核 · +${ban?30:50}`);}

/* —— 城市 / 图例 —— */
function openCityPicker(){const list=Object.entries(CITIES).sort((a,b)=>b[1].n-a[1].n);
  openSheet(`<div class="h-title">去哪座城</div><div class="sub">${D.meta.cities} 城 · ${D.meta.spots} 钓位 · 带 <span style="color:var(--s-bounty)">金角</span> 的城市有悬赏</div>
   <div class="picker sec"><button class="${APP.city==='全国'?'on':''}" onclick="flyCity('全国')">全国<small>${D.meta.spots}</small></button>${list.map(([k,v])=>`<button class="${APP.city===k?'on':''}" onclick="flyCity('${k}')" style="position:relative">${k}<small>${v.n} 点${v.z?' · '+v.z+' 片':''}</small>${v.b?'<i style="position:absolute;right:6px;top:6px;width:6px;height:6px;border-radius:50%;background:var(--s-bounty)"></i>':''}</button>`).join('')}</div>`);}
function openLegend(){const S={state:'official',glyph:'bobber',inPeak:true,bounty:0,n:''};
  const p=(st,g,flag)=>`<div class="pin ${st}" style="margin:0 auto"><div class="head">${ic(g)}</div><div class="tail"></div>${flag||''}</div>`;
  openSheet(`<div class="legend-sheet"><div class="h-title">看懂阿汐地图</div><div class="sub">颜色 = 能不能钓；图形 = 怎么钓；角标 = 现在值不值得去</div>
   <div class="sec-h sec">颜色：能不能钓</div>
   ${[['official','shield','官方可钓','有官方公告/划定，放心去'],['community','users','钓友常钓','很多人在钓，但没有官方背书'],['doubt','scan','位置存疑','坐标离水远或数据对不上，欢迎纠错（虚线圈）'],['closed','lock','禁渔期中','本月禁渔，看公告再去'],['ban','ban','禁钓红线','水源地/保护区，别下竿，不提供导航（斜纹）']].map(([s,g,a,b])=>`<div class="lg">${p(s,g)}<div><b style="color:var(--s-${s})">${a}</b>${b}</div></div>`).join('')}
   <div class="sec-h sec">图形：怎么钓</div><div class="grid3">${[['bobber','台钓·手竿'],['lure','路亚'],['cast','海钓岸投'],['boat','船钓·铁板'],['rock','矶钓'],['coin','黑坑/付费']].map(([g,t])=>`<div class="kpi" style="text-align:center">${ic(g,'s24')}<div class="k" style="justify-content:center">${t}</div></div>`).join('')}</div>
   <div class="sec-h sec">角标：值不值得去</div>
   <div class="lg">${p('community','bobber','<span class="flag hot">旺</span>')}<div><b>当季旺口</b>本月在这个钓位的旺季</div></div>
   <div class="lg">${p('doubt','bobber','<span class="flag bounty">+20</span>')}<div><b style="color:var(--s-bounty)">悬赏</b>这里有疑问，去现场点一下就能拿积分</div></div>
   <div class="lg"><div class="shoal" style="width:44px;height:44px;margin:0 auto"><div class="ring" style="background:conic-gradient(#3BE8A0 0 90deg,#2FD5FF 90deg 250deg,#B49BFF 250deg 320deg,#FF4D6D 320deg)"></div><div class="core" style="width:32px;height:32px;font-size:12px">23</div></div><div><b>鱼群气泡</b>缩小地图时钓位聚成一团，外圈颜色 = 这片能钓/禁钓的比例</div></div>
   <div class="lg"><div class="bounty" style="margin:0 auto;transform:scale(.8)"><div class="hex">悬赏<small>+60</small></div></div><div><b>区域悬赏 / 说法打架</b>金色虚线圈 = 这片说法有分歧，等你去定论</div></div>
   <div class="lg"><div style="width:40px;height:40px;border-radius:50%;margin:0 auto;border:2px solid #3BE8A0;background:rgba(59,232,160,.16)"></div><div><b>钓区是“面”不是“点”</b>色块内都能钓，中心点只是代表</div></div></div>`);}

/* ============================================================
   2. 看天（Windy 级）
   ============================================================ */
let WXMAP,wxInited=false;
const WX_LAYERS=[['wind','wind','风'],['wave','wave','浪'],['temp','thermo','温'],['pres','gauge','压'],['rain','rain','雨'],['fish','fish','鱼口']];
function wxEnter(){WX.active=true;if(!wxInited){wxInited=true;
    WXMAP=L.map('wxmap',{zoomControl:false,attributionControl:true,minZoom:3,maxZoom:12,zoomSnap:.25}).setView(APP.wxAt||[32,116],APP.wxAt?8:5);
    const esri='https://server.arcgisonline.com/ArcGIS/rest/services/';
    L.tileLayer(esri+'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:16,attribution:'Esri · Open-Meteo'}).addTo(WXMAP);
    WXMAP.createPane('labels').style.zIndex=450;WXMAP.getPane('labels').style.pointerEvents='none';
    L.tileLayer('https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',{subdomains:'123',maxNativeZoom:18,pane:'labels',className:'wx-lbl'}).addTo(WXMAP);
    WX.init(WXMAP);
    WX.on(e=>{if(e==='render'||e==='time')wxUpdateUI();if(e==='data')wxDataUI();if(e==='loading')$('#wxSrc').innerHTML='<span class="live" style="background:var(--s-closed)"></span>正在拉取网格…';if(e==='queued')$('#wxSrc').innerHTML='<span class="live" style="background:var(--s-closed)"></span>视野已变，稍后刷新新区域网格';});
    WXMAP.on('move',()=>{wxUpdateUI();});
    $('#wxLayers').innerHTML=WX_LAYERS.map(([k,i,t])=>`<button class="wx-l ${k==='fish'?'ai':''} ${k===WX.layer?'on':''}" data-l="${k}" onclick="wxLayer('${k}')">${ic(i,'s18')}${t}</button>`).join('');
    WX.fetchGrid(WXMAP.getBounds());initTimeline();
  }else{setTimeout(()=>{WXMAP.invalidateSize();WX.resize();if(APP.wxAt){WXMAP.setView(APP.wxAt,8);APP.wxAt=null;}},60);}}
function openWxAt(la,lo){APP.wxAt=[la,lo];go('wx');}
function wxLayer(k){WX.layer=k;WX.dirty=true;$$('.wx-l').forEach(b=>b.classList.toggle('on',b.dataset.l===k));wxLegend();wxUpdateUI();}
function wxLegend(){const r=WX.RAMPS[WX.layer];$('#wxLegend').innerHTML=`<span>${r[0][0]}</span><div class="bar" style="background:${WX.rampCSS(WX.layer)}"></div><span>${r[r.length-1][0]} ${WX.UNITS[WX.layer]}</span>`;}
function wxDataUI(){const D2=WX.data;$('#wxSrc').innerHTML=D2.stale?'<span class="live" style="background:var(--s-closed)"></span>刷新受限，沿用上一份实时网格':D2.sim?'<span class="live" style="background:var(--s-closed)"></span>离线模拟场（网络不可用）':`<span class="live"></span>Open-Meteo 实时网格 · ${D2.nx*D2.ny} 格点 · 逐小时`;
  const days=[];let last='';D2.times.forEach((t,i)=>{const d=t.slice(5,10);if(d!==last){days.push([i,t]);last=d;}});
  $('#tlDays').innerHTML=days.map(([i,t],k)=>{const w=((k<days.length-1?days[k+1][0]:D2.times.length)-i)/D2.times.length*100;const dt=new Date(t.slice(0,10));return `<span style="flex:0 0 ${w}%">${'日一二三四五六'[dt.getDay()]?'周'+'日一二三四五六'[dt.getDay()]:''} ${t.slice(8,10)}</span>`;}).join('');
  $('#tlNow').style.left=(D2.nowIdx/(D2.times.length-1)*100)+'%';wxLegend();wxUpdateUI();}
function nearestCity(la,lo){let best=null,bd=1e12;for(const [k,v] of Object.entries(CITIES)){const d=dist(la,lo,v.la,v.lo);if(d<bd){bd=d;best=k;}}return [best,bd];}
function wxUpdateUI(){if(!WX.data||!WXMAP)return;const c=WXMAP.containerPointToLatLng([WXMAP.getSize().x/2,WXMAP.getSize().y*.44]);const r=WX.read(c.lat,c.lng);if(!r)return;
  const [cn,cd]=nearestCity(c.lat,c.lng);$('#wxPlace').innerHTML=`${ic('pin','s16')}${cd<60000?cn+' 附近':`北纬 ${c.lat.toFixed(1)}° 东经 ${c.lng.toFixed(1)}°`}`;
  const t=WX.data.times[Math.round(WX.t)]||'';const dt=new Date(t);$('#wxTime').textContent=`${t.slice(5,10).replace('-','/')} 周${'日一二三四五六'[dt.getDay()]} ${t.slice(11,16)} ${Math.round(WX.t)===WX.data.nowIdx?'· 现在':Math.round(WX.t)<WX.data.nowIdx?'· 过去':'· 预报'}`;
  const L2=WX.layer;const val={wind:[r.spd.toFixed(1),'m/s',`${WX.dir8(r.dir)}风 ${r.bf} 级 · 阵风 ${r.gust.toFixed(0)} m/s`],temp:[r.temp.toFixed(1),'°C','体感'+(r.temp<8?'偏冷':r.temp<16?'微凉':r.temp>30?'偏热':'舒适')],pres:[r.pres.toFixed(0),'hPa',`6h ${r.dp>=0?'+':''}${r.dp.toFixed(1)} ${r.dp>1?'升压':r.dp<-1.5?'降压':'稳压'}`],
    wave:[isNaN(r.wave)?'陆地':r.wave.toFixed(1),isNaN(r.wave)?'':'m',isNaN(r.wave)?'移到海上看浪':`周期 ${r.wper.toFixed(0)} 秒`],rain:[r.rain.toFixed(1),'mm/h',r.rain<.1?'无雨':r.rain<2?'小雨增氧':'雨大慎行'],fish:[Math.round(r.fish),'分',WX.fishLabel(r.fish)+' · 阿汐鱼口指数']}[L2];
  $('#wxProbe').innerHTML=`<div class="v num">${val[0]}<small>${val[1]}</small></div><div class="d">${val[2]}</div>`;
  $('#wxRead').innerHTML=WX.interpret(r)+(r.tide&&!isNaN(r.wave)?` 满潮 ${r.tide.hi.join('、')||'-'}，干潮 ${r.tide.lo.join('、')||'-'}，现在${r.tide.rising?'涨':'退'}潮。`:'');
  $('#wxM').innerHTML=[['风',r.bf+'级'],['浪',isNaN(r.wave)?'—':r.wave.toFixed(1)+'m'],['压',(r.dp>=0?'+':'')+r.dp.toFixed(1)],['温',Math.round(r.temp)+'°'],['雨',r.rain.toFixed(1)],['鱼口',Math.round(r.fish)]].map(([k,v],i)=>`<div style="${i===5?'background:rgba(155,140,255,.14)':''}"><b>${v}</b><span>${k}</span></div>`).join('');
  const p=WX.t/(WX.data.times.length-1)*100;$('#tlKnob').style.left=p+'%';$('#tlFill').style.width=p+'%';$('#tlTip').style.left=p+'%';$('#tlTip').textContent=t.slice(11,16);}
function initTimeline(){const tl=$('#tl');const set=e=>{const r=tl.getBoundingClientRect();const x=(e.touches?e.touches[0].clientX:e.clientX)-r.left;WX.t=Math.max(0,Math.min(1,x/r.width))*(WX.data.times.length-1);WX.dirty=true;wxUpdateUI();};
  let dn=false;tl.addEventListener('pointerdown',e=>{dn=true;WX.playing=false;$('#wxPlay').innerHTML=ic('play','s18');set(e);});window.addEventListener('pointermove',e=>dn&&set(e));window.addEventListener('pointerup',()=>dn=false);}
function wxPlay(){WX.playing=!WX.playing;$('#wxPlay').innerHTML=ic(WX.playing?'pause':'play','s18');}
function wxJump(la,lo,z){WXMAP.flyTo([la,lo],z,{duration:1.2});}
function wxSpeak(){speak('阿汐看天。'+$('#wxRead').textContent);}

/* —— 语音：中文女声白名单（遵守 TECH_GUARDRAILS）—— */
function pickVoice(){const vs=speechSynthesis.getVoices().filter(v=>/^(zh|cmn)/i.test(v.lang));const male=/Kangkang|Yunxi|Yunjian|Yunyang|Male|Eddy|Reed|Rocko|Grandpa/i;
  const white=/Xiaoxiao|Xiaoyi|Tingting|Meijia|Sinji|Huihui|Yaoyao|Google 普通话/i;return vs.find(v=>white.test(v.name))||vs.find(v=>!male.test(v.name));}
function speak(t){if(!('speechSynthesis' in window))return toast('此浏览器不支持语音');speechSynthesis.cancel();
  t=t.replace(/°C|°/g,'摄氏度').replace(/m\/s/g,'米每秒').replace(/hPa/g,'百帕').replace(/(\d)m\b/g,'$1米').replace(/mm\/h/g,'毫米每小时').replace(/\//g,'');
  const u=new SpeechSynthesisUtterance(t);const v=pickVoice();if(!v){toast('本机没有中文女声，建议用 Edge 或下载系统女声');return;}u.voice=v;u.lang=v.lang;u.rate=1.02;speechSynthesis.speak(u);toast(`${ic('speaker','s16')} ${v.name} 播报中`);}
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=()=>{};

/* ============================================================
   3. 阿汐 AI
   ============================================================ */
let aiInit=false;
function aiEnter(){if(aiInit)return;aiInit=true;aiSay(`我是阿汐。地图上 ${D.meta.spots} 个钓位、实时风浪气压都在我这。想去哪钓、钓什么、怎么调漂，直接问。`);}
function aiSay(html,extra=''){const el=document.createElement('div');el.className='msg ai glass';el.innerHTML=html+extra+`<div class="row" style="gap:12px;margin-top:6px;color:var(--ink-3);font-size:11px"><span class="row" style="gap:3px;cursor:pointer" onclick="speak(this.closest('.msg').innerText)">${ic('speaker','s14')}播报</span><span>规则引擎直出 · 0 token</span></div>`;$('#chat').appendChild(el);setTimeout(()=>$('#v-ai .page').scrollTo({top:1e6,behavior:'smooth'}),50);}
function meSay(t){const el=document.createElement('div');el.className='msg me';el.textContent=t;$('#chat').appendChild(el);}
function typing(){const el=document.createElement('div');el.className='msg ai glass typing';el.innerHTML='<span></span><span></span><span></span>';$('#chat').appendChild(el);$('#v-ai .page').scrollTo({top:1e6,behavior:'smooth'});return el;}
function miniSpot(s){return `<div class="mini-spot" onclick="go('map');setTimeout(()=>{MAP.flyTo(P(D.spots.find(x=>x.i==='${s.i}')),14);selectSpot(D.spots.find(x=>x.i==='${s.i}'),D.spots.find(x=>x.i==='${s.i}').mk)},300)"><div class="pin ${s.state}" style="transform:scale(.85)"><div class="head">${ic(s.glyph)}</div></div><div style="flex:1"><div class="n">${s.n}</div><div class="m">${STATE_TXT[s.state]} · ${s.f.split('、').slice(0,3).join('/')}</div></div>${ic('right','s16')}</div>`;}
async function ask(q){if(!q)return;meSay(q);$('#q').value='';const ty=typing();await new Promise(r=>setTimeout(r,700));ty.remove();
  const city=APP.city==='全国'?'北京':APP.city;
  if(/去哪|推荐|哪里/.test(q)){const c=CITIES[city];const w=await pointWx(c.la,c.lo);const ss=D.spots.filter(s=>s.c===city&&(s.state==='official'||s.state==='community')).sort((a,b)=>(b.cp==='O')-(a.cp==='O')||(b.inPeak-a.inPeak)).slice(0,3);
    const best=w?w.fi.slice().sort((a,b)=>b[1]-a[1])[0]:null;
    aiSay(`<b>${city}</b>${w?`现在${Math.round(w.t)}°，${WX.dir8(w.d)}风 ${WX.beaufort(w.w)} 级，气压${w.dp>1?'稳升':w.dp<-1.5?'在掉':'平稳'}——鱼口<b style="color:var(--coral)">${WX.fishLabel(w.fi[0][1])}</b>，最佳在 <b style="color:var(--tide)">${best[0]}</b> 前后。`:''}挑了 3 个能去的（官方可钓优先、当季优先）：`,`<div class="cards">${ss.map(miniSpot).join('')}</div>`);}
  else if(/识鱼|拍照|这是什么鱼/.test(q)){aiSay('收到照片，正在识别…',`<div class="scan"><img src="${IMG.tuna}"><div class="box"></div><div class="lab">黄鳍金枪鱼 · 94%</div></div><div style="margin-top:8px"><b>黄鳍金枪鱼</b> · 估重 16–19 kg · 南海外海常见。已点亮你的图鉴，并写入今日钓获日志。</div>`);APP.dexNew=true;}
  else if(/铁板|放线|深海/.test(q)){const g=D.grids[0];aiSay(`<b>${g.name}</b>：${g.tackle_core}<br><span style="color:var(--ink-3)">窗口：${g.tide_window}<br>红线：${g.wind_wave_redline}</span>`,`<div style="margin-top:6px"><span class="badge ai">${g.status}</span></div>`);}
  else if(/禁渔|能不能钓|违规/.test(q)){const ss=D.spots.filter(s=>s.c===city);const cl=ss.filter(s=>s.state==='closed'),bn=ss.filter(s=>s.state==='ban');
    aiSay(`${city} ${MONTH} 月：<b style="color:var(--s-closed)">${cl.length} 个钓位在禁渔期</b>，<b style="color:var(--s-ban)">${bn.length} 处禁钓红线</b>（多为水源地/保护区）。红线区阿汐不提供导航，去之前看一眼地图颜色就行。`,`<div class="cards">${bn.slice(0,2).map(miniSpot).join('')}</div>`);}
  else if(/调漂|台钓|浮漂/.test(q)){aiSay('冬季鲫鱼口轻，建议<b>调四钓二</b>：空钩半水调到 4 目，挂饵找底后钓 2 目。走水大就换枣核漂、加铅，调 3 钓 2。北风天选背风岸、深水 2–3 米。');}
  else{aiSay(`这个问题阿汐会结合「钓点网格知识 + 实时风浪 + 你的钓法」回答。演示版先接了规则引擎：试试问“今天去哪钓”“拍照识鱼”“深海铁板怎么放线”“${city}哪里禁钓”。`);}}
function askAxiAbout(id){const s=D.spots.find(x=>x.i===id);go('ai');setTimeout(()=>ask(`${s.n} 这个天气能去吗？`),300);}

/* ============================================================
   4. 渔圈（社区）
   ============================================================ */
const MASTERS=[
 {id:'m1',name:'黑牛',init:'牛',col:'#0E7490',tag:'深海铁板',area:'海南·深海一号 / 南油',ch:'深海一号',stats:[['14','鱼种勋章'],['108斤','金枪纪录'],['860万','实拍播放']],live:'今晚 20:30 直播：夜灯 300g 铁板放线'},
 {id:'m2',name:'长海船长·老周',init:'周',col:'#1E3A8A',tag:'北黄海船钓',area:'大连·獐子岛 / 海洋岛',ch:'长海群岛',stats:[['11','鱼种勋章'],['10年','船长资历'],['98%','钓友好评']],live:'周六带队：獐子岛黄条鰤 · 剩 2 座'},
 {id:'m3',name:'湘江阿哲',init:'哲',col:'#065F46',tag:'江河台钓 / 路亚',area:'长沙湘江 / 千岛湖',ch:'湘江',stats:[['9','鱼种勋章'],['TOP8','零空军榜'],['6.8千','同款跟买']],live:'答疑：北风天怎么选背风洄水湾'}];
const USERS=[['老K钓鱼','K','#7C3AED'],['野钓小王','王','#0E7490'],['路亚阿飞','飞','#B45309'],['温榆河守塘人','守','#047857'],['海边老张','张','#1D4ED8'],['矶钓狂人','矶','#BE123C']];
function channels(){const m={};D.spots.forEach(s=>{const k=s.c+'|'+s.water;(m[k]=m[k]||{k,c:s.c,w:s.water,ss:[]}).ss.push(s);});
  return Object.values(m).map(ch=>{const h=hash(ch.k);ch.online=20+h%380;ch.reports=3+h%40;ch.peak=ch.ss.filter(s=>s.inPeak&&s.state!=='ban'&&s.state!=='closed').length;ch.closed=ch.ss.filter(s=>s.state==='closed').length;ch.ban=ch.ss.filter(s=>s.state==='ban').length;
    ch.bounty=ch.ss.filter(s=>s.bounty).length+D.zones.filter(z=>z.c===ch.c&&z.wb.includes(ch.w)&&z.bounty).length;const fc={};ch.ss.forEach(s=>s.f.split(/[、,，]/).forEach(f=>{f=f.trim();if(f)fc[f]=(fc[f]||0)+1;}));ch.fish=Object.entries(fc).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);return ch;}).sort((a,b)=>b.ss.length-a.ss.length||b.bounty-a.bounty);}
function chSummary(ch){return `${ic('spark','s14')} <b>阿汐日报</b> · ${ch.ss.length} 个钓位，${ch.peak?`<b style="color:var(--coral)">${ch.peak} 个正当季</b>，`:''}主打${ch.fish.join('、')}${ch.closed?`；${ch.closed} 个在禁渔期`:''}${ch.ban?`；${ch.ban} 处红线`:''}${ch.bounty?`；<b style="color:var(--s-bounty)">${ch.bounty} 个悬赏</b>待证`:''}。`;}
let FAM_SEG='ch';
function renderFam(){const segs=[['ch','水域频道'],['news','鱼讯'],['master','大师堂'],['trip','约钓拼船'],['bounty','悬赏榜']];
  $('#famSeg').innerHTML=segs.map(([k,t])=>`<button class="${FAM_SEG===k?'on':''}" onclick="FAM_SEG='${k}';renderFam()">${t}</button>`).join('');
  const el=$('#famFeed');const CH=channels();
  if(FAM_SEG==='ch'){el.innerHTML=`<div class="sub" style="padding:0 4px">每一片水都有自己的频道：钓友实时报鱼讯、大师坐镇答疑、阿汐每天把聊天浓缩成一份日报。</div>
    <div class="sec-h" style="margin:4px 4px 0">我加入的</div>
    <div style="display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px">${CH.filter(c=>['北京','武汉','成都','上海'].includes(c.c)).slice(0,6).map(c=>`<div class="glass" onclick="openChannel('${c.k}')" style="flex:none;width:128px;border-radius:18px;padding:10px;cursor:pointer"><div style="font-weight:800;font-size:13.5px"><span style="color:var(--tide)">#</span>${c.w}</div><div style="font-size:10.5px;color:var(--ink-3)">${c.c} · ${c.online} 人在线</div><div class="row" style="gap:4px;margin-top:6px;font-size:10.5px"><span class="live"></span>${c.reports} 条新鱼讯</div></div>`).join('')}</div>
    <div class="sec-h" style="margin:8px 4px 0">热门频道 <small>按钓位数</small></div>
    ${CH.slice(0,14).map(c=>`<div class="ch-card glass" onclick="openChannel('${c.k}')"><div class="wm">${c.w.slice(0,2)}</div><div class="row" style="justify-content:space-between"><div class="nm"><span class="hash">#</span>${c.w}<span class="badge mute" style="height:20px;font-size:10.5px">${c.c}</span></div><div class="avs">${USERS.slice(hash(c.k)%3,hash(c.k)%3+3).map(u=>`<i style="background:${u[2]}">${u[1]}</i>`).join('')}</div></div>
      <div class="meta"><span><b>${c.online}</b> 在线</span><span><b>${c.reports}</b> 今日鱼讯</span><span><b>${c.ss.length}</b> 钓位</span>${c.bounty?`<span style="color:var(--s-bounty)"><b style="color:var(--s-bounty)">${c.bounty}</b> 悬赏</span>`:''}</div><div class="sum">${chSummary(c)}</div></div>`).join('')}`;}
  else if(FAM_SEG==='news'){const okS=D.spots.filter(s=>s.state==='official'||s.state==='community');
    const tuna=okS.find(s=>/金枪/.test(s.f))||okS.find(s=>s.m&&s.groups.includes('boat'));const amber=okS.find(s=>/黄条|鰤/.test(s.f))||okS.find(s=>s.m&&s.c==='大连');
    const fresh=okS.filter(s=>!s.m&&!s.pay).filter((s,i)=>i%41===3).slice(0,5);
    const posts=[[tuna,'黄鳍金枪鱼',IMG.tuna],[fresh[0]],[amber,'黄条鰤',IMG.amber],...fresh.slice(1).map(x=>[x])].filter(x=>x[0]);
    el.innerHTML=`<div class="card row" style="gap:8px;font-size:12px">${ic('info','s16')}<span>鱼讯是结构化的：鱼种 / 数量 / 重量 / 钓法 / 饵 / 钓位，AI 识鱼自动核验。以下为<b>示例内容</b>，钓位为真实数据。</span></div>`+posts.map(([s,fn,img],i)=>{const u=USERS[i%USERS.length];const f=fn||s.f.split(/[、,，]/)[0];
      return `<div class="post glass"><div class="u"><div class="ava" style="background:${u[2]}">${u[1]}</div><div style="flex:1"><div class="n">${u[0]}${i%2?`<span class="badge gold" style="height:18px;font-size:9.5px">${ic('crown','s14')}守塘人</span>`:''}</div><div class="m">${[12,35,58,90,120,180,240,300][i]} 分钟前 · <span style="color:var(--tide)">#${s.water}</span> · ${s.c}</div></div><button class="btn sm ghost" style="height:28px">关注</button></div>
      <div class="catch"><div class="img" style="${img?`background-image:url(${img})`:'display:grid;place-items:center;background:rgba(47,213,255,.08);color:var(--tide)'}">${img?'':ic('fish','s24')}<span class="v">${ic('scan','s14')}AI 核验</span></div><div class="kv"><span>鱼种</span><b>${f}</b><span>收获</span><b>${img?(1+hash(s.i)%3)+' 尾 · 最大 '+(12+hash(s.i)%20)+' 斤':(2+hash(s.i)%9)+' 尾 · 最大 '+(0.4+hash(s.i)%20/10).toFixed(1)+' 斤'}</b><span>钓法</span><b>${img?s.st.find(x=>/铁板|船钓/.test(x))||s.st[0]:s.st[0]}</b><span>钓位</span><b style="color:var(--tide);cursor:pointer" onclick="go('map');setTimeout(()=>{const z=D.spots.find(x=>x.i==='${s.i}');MAP.flyTo(P(z),14);selectSpot(z,z.mk)},300)">${s.n.split('·').slice(-1)[0].replace(/\s*\[.*\]/,'').slice(0,9)} ›</b></div></div>
      <div class="acts"><span>${ic('heart','s16')}${20+hash(s.i)%300}</span><span>${ic('comment','s16')}${hash(s.n)%40}</span><span>${ic('share','s16')}同款钓法</span></div></div>`;}).join('');}
  else if(FAM_SEG==='master'){el.innerHTML=`<div class="sub" style="padding:0 4px">大师不只是网红：每位大师<b style="color:var(--ink)">坐镇一个水域频道</b>，答疑、带队、开课；俱乐部宣传 0 抽佣，带货返佣全归大师。</div>`+MASTERS.map(m=>`<div class="master glass"><div class="glow" style="background:${m.col}"></div><div class="row"><div class="ava" style="width:54px;height:54px;font-size:20px;background:linear-gradient(135deg,${m.col},#22D3EE)">${m.init}</div><div style="flex:1"><div style="font-weight:900;font-size:16px">${m.name}</div><div class="row" style="gap:4px;margin-top:3px"><span class="badge official" style="height:20px;font-size:10px">${ic('shield','s14')}认证大师</span><span class="badge mute" style="height:20px;font-size:10px">${m.tag}</span></div></div></div>
     <div style="font-size:11.5px;color:var(--ink-3);margin-top:8px">${ic('pin','s14')} ${m.area} · 坐镇 <b style="color:var(--tide)">#${m.ch}</b></div>
     <div class="grid3" style="margin-top:10px">${m.stats.map(([v,k])=>`<div class="kpi"><div class="v num" style="font-size:16px">${v}</div><div class="k">${k}</div></div>`).join('')}</div>
     <div class="alert gold" style="margin-top:10px;padding:9px 11px">${ic('bolt','s16')}<span>${m.live}</span></div>
     <div class="row" style="gap:8px;margin-top:10px"><button class="btn sm pri" style="flex:1">${ic('comment','s14')}问大师</button><button class="btn sm ghost" style="flex:1">${ic('play','s14')}实拍视频</button><button class="btn sm ghost" style="flex:1">${ic('gift','s14')}严选装备</button></div></div>`).join('')+
     `<div class="card row" style="gap:10px">${ic('crown','s24')}<div style="font-size:12px;line-height:1.55"><b>成长路径</b>：钓友 → 守塘人（频道首证 3 次）→ 校准官（准确率 ≥90%）→ 认证大师（实拍佐证 + 频道口碑）</div></div>`;}
  else if(FAM_SEG==='trip'){const trips=[['深海一号 · 夜灯铁板拼船','海南陵水 · 12/06 18:00 出港','黑牛带队',6,8,'¥1,280/人','boat'],['獐子岛黄条鰤 · 2 日船钓','大连长海 · 12/13','老周带队',6,8,'¥1,680/人','boat'],['温榆河周末野钓','北京顺义 · 周六 06:30','野钓小王发起',3,6,'AA 油费','bobber'],['南岸嘴路亚夜战 + 顺路作证','武汉 · 周五 19:00','路亚阿飞发起',2,5,'免费 · 悬赏 +60','lure']];
    el.innerHTML=`<div class="sub" style="padding:0 4px">拼船是海钓最大的痛点：凑不齐人、怕被坑。约钓卡把船期、座位、费用、带队人一次说清。</div>`+trips.map(t=>`<div class="trip glass"><div class="row"><div class="ava" style="background:rgba(47,213,255,.12);color:var(--tide);border-radius:14px">${ic(t[6],'s24')}</div><div style="flex:1"><div style="font-weight:800;font-size:14.5px">${t[0]}</div><div style="font-size:11.5px;color:var(--ink-3)">${t[1]} · ${t[2]}</div></div><b style="font-size:13px;color:${t[5].includes('悬赏')?'var(--s-bounty)':'var(--ink)'}">${t[5]}</b></div>
      <div class="seats">${Array.from({length:t[4]},(_,i)=>`<i class="${i<t[3]?'f':''}"></i>`).join('')}</div><div class="row" style="justify-content:space-between;margin-top:8px;font-size:11.5px;color:var(--ink-3)"><span>${t[3]}/${t[4]} 座 · 剩 ${t[4]-t[3]} 座</span><button class="btn sm coral" style="height:30px" onclick="toast('已报名，船家会在频道里联系你')">我要上车</button></div></div>`).join('');}
  else{const top=D.tasks.filter(t=>t.q_in==='queue').sort((a,b)=>b.pr-a.pr).slice(0,8);
    el.innerHTML=`<div class="alert gold">${ic('bounty','s24')}<div><b>本周悬赏季 · ${D.meta.queue} 个待证</b><br>每个悬赏都来自真实数据矛盾。P0 双倍，首证署名，频道首证 3 次成为守塘人。</div></div>
    <div class="sec-h" style="margin:6px 4px 0">头号悬赏</div>${top.map(t=>`<div class="mini-spot glass" onclick="openTask('${t.id}')"><span style="color:var(--s-bounty)">${ic('bounty','s24')}</span><div style="flex:1"><div class="n">${t.tn}</div><div class="m">${t.c} · ${t.q.slice(0,22)}…</div></div><div style="text-align:right"><b class="num" style="color:var(--s-bounty)">+${t.pts*(t.tier==='P0'?2:1)}</b><div style="font-size:10px;color:var(--ink-3)">${t.tier}</div></div></div>`).join('')}
    <div class="sec-h" style="margin:10px 4px 0">钓点侦探榜 <small>示例</small></div><div class="glass" style="border-radius:20px;padding:4px 12px">${USERS.slice(0,5).map((u,i)=>`<div class="lb"><span class="rk ${i<3?'t':''}">${i+1}</span><div class="ava" style="width:30px;height:30px;font-size:12px;background:${u[2]}">${u[1]}</div><div style="flex:1;font-weight:700;font-size:13px">${u[0]}<div style="font-size:10.5px;color:var(--ink-3);font-weight:500">首证 ${30-i*5} · 准确率 ${96-i*2}%</div></div><b class="num">${4200-i*640}</b></div>`).join('')}</div>`;}}
function openChannel(k){const ch=channels().find(c=>c.k===k);if(!ch)return;const masters=MASTERS.filter(m=>ch.w.includes(m.ch)||m.ch.includes(ch.w));
  const ts=ch.ss.flatMap(s=>s.tasks.map(t=>({t,s}))).sort((a,b)=>b.t.pr-a.t.pr).slice(0,3);
  if(APP.tab!=='fam')go('fam');
  openSheet(`<div class="row" style="gap:6px;margin-top:4px"><span class="badge community">${ic('hash','s14')}水域频道</span><span class="badge mute">${ch.c}</span><span class="row" style="gap:4px;font-size:11px;color:var(--ink-3)"><span class="live"></span>${ch.online} 人在线</span></div>
   <div class="h-title" style="font-size:24px"><span style="color:var(--tide)">#</span>${ch.w}</div>
   <div class="sum card" style="background:rgba(155,140,255,.08);border-color:rgba(155,140,255,.25);font-size:12.5px;line-height:1.6">${chSummary(ch)}<br><span style="color:var(--ink-3);font-size:11px">由阿汐汇总频道鱼讯与钓点数据 · 每天 6:00 更新</span></div>
   <div class="grid2 sec"><div class="card row" style="gap:8px">${ic('crown','s24')}<div><div style="font-weight:800;font-size:13px">守塘人</div><div style="font-size:11px;color:var(--s-bounty)">虚位以待 · 首证 3 次即上任</div></div></div><div class="card row" style="gap:8px">${ic('shield','s24')}<div><div style="font-weight:800;font-size:13px">坐镇大师</div><div style="font-size:11px;color:var(--ink-3)">${masters[0]?masters[0].name:'招募中'}</div></div></div></div>
   ${ts.length?`<div class="sec"><div class="sec-h">频道悬赏 <small>完成即计入守塘人</small></div>${ts.map(({t})=>`<div class="mini-spot" onclick="openTask('${t.id}')" style="margin-bottom:6px"><span style="color:var(--s-bounty)">${ic('bounty','s18')}</span><div style="flex:1"><div class="n">${t.tn}</div><div class="m">${t.q}</div></div><b class="num" style="color:var(--s-bounty)">+${t.pts*(t.tier==='P0'?2:1)}</b></div>`).join('')}</div>`:''}
   <div class="sec"><div class="sec-h">频道钓位 <small>${ch.ss.length} 个</small></div>${ch.ss.slice(0,8).map(s=>miniSpot(s)).join('<div style="height:6px"></div>')}</div>
   <div class="row sec" style="gap:8px"><button class="btn coral" style="flex:1" onclick="openReport('${ch.w}')">${ic('fish','s18')}报鱼讯</button><button class="btn ghost" style="flex:1" onclick="toast('已加入频道')">${ic('plus','s18')}加入频道</button></div>`);}
function openReport(w){const fish=['鲫鱼','鲤鱼','翘嘴','鲈鱼','黑鱼','鳜鱼','白条','罗非','黑鲷','黄条鰤','金枪鱼','鱿鱼'];
  openSheet(`<div class="h-title">报鱼讯</div><div class="sub">三下搞定，不用打字${w?` · <span style="color:var(--tide)">#${w}</span>`:''}</div>
   <div class="sec-h sec">1 · 钓到什么</div><div class="row wrap" style="gap:6px">${fish.map(f=>`<button class="chip glass" onclick="this.classList.toggle('on')">${f}</button>`).join('')}</div>
   <div class="sec-h sec">2 · 口怎么样</div><div class="grid3">${[['空军','x'],['有口','fish'],['爆护','flame']].map(([t,i],k)=>`<button class="btn ghost" style="height:58px;flex-direction:column;gap:2px;font-size:13px" onclick="$$('.rp').forEach(b=>b.classList.remove('on'));this.classList.add('on')" class="rp">${ic(i,'s18')}${t}</button>`).join('')}</div>
   <div class="sec-h sec">3 · 拍一张 <small>AI 自动识鱼估重</small></div><button class="card row" style="width:100%;height:80px;justify-content:center;gap:8px;border-style:dashed;color:var(--ink-2)" onclick="toast('AI 识别：鲫鱼 ×6 · 最大约 0.6 斤')">${ic('camera','s24')}拍照 / 选图</button>
   <button class="btn coral sec" style="width:100%" onclick="addPoints(15);closeSheet();toast('鱼讯已发布 +15 · 频道日报会引用你')">${ic('send','s18')}发布到频道</button>`);}

/* ============================================================
   5. 我的
   ============================================================ */
function renderMe(){const lv=APP.points;
  $('#meBody').innerHTML=`<div class="me-hero glass"><div class="row" style="position:relative"><div class="ava" style="width:60px;height:60px;font-size:22px;background:linear-gradient(135deg,#0E7490,#7C3AED)">岚</div><div style="flex:1"><div style="font-weight:900;font-size:19px">钓友 · 阿岚</div><div class="row" style="gap:4px;margin-top:4px"><span class="badge" style="height:20px;font-size:10.5px;--c:var(--ai)">Lv.4 老钓手</span><span class="badge gold" style="height:20px;font-size:10.5px">${ic('crown','s14')}校准官候选</span></div></div><button class="iconbtn" onclick="toggleTheme()">${ic(document.documentElement.dataset.theme==='day'?'moon':'sun')}</button></div>
     <div class="lvl"><i></i></div><div style="font-size:10.5px;color:var(--ink-3);margin-top:4px;position:relative">再首证 2 次升级「校准官」：可批量确认、画范围、仲裁打架</div>
     <div class="grid3" style="margin-top:12px;position:relative"><div class="kpi"><div class="v num">${lv}</div><div class="k">${ic('coin','s14')}积分</div></div><div class="kpi"><div class="v num">${APP.firsts}</div><div class="k">${ic('flag','s14')}首证</div></div><div class="kpi"><div class="v num">2</div><div class="k">${ic('crown','s14')}守塘</div></div></div></div>
   <div style="padding:0 14px">
   <div class="sec"><div class="sec-h">勋章</div><div class="medals">${[['flag','首证者','#FFD166'],['shield','红线卫士','#FF4D6D'],['bobber','台钓百竿','#2FD5FF'],['boat','出海 10 次','#3DF2D0'],['crown','温榆河守塘','#FFB547'],['spark','阿汐挚友','#9B8CFF']].map(([i,t,c])=>`<div class="medal"><div class="m" style="background:radial-gradient(circle at 30% 25%,${c}55,${c}10);border:1px solid ${c}66;color:${c};box-shadow:0 0 18px ${c}33">${ic(i)}</div>${t}</div>`).join('')}</div></div>
   <div class="sec"><div class="sec-h">我的图鉴 <small>拍照识鱼自动点亮</small></div><div class="dex"><div class="f"><img src="${IMG.tuna}"><div class="nm">黄鳍金枪鱼</div></div><div class="f"><img src="${IMG.amber}"><div class="nm">黄条鰤</div></div>${['鳜鱼','翘嘴','黑鲷','鲈鱼'].map(f=>`<div class="f lock">${ic('lock','s24')}<div class="nm" style="background:none;color:var(--ink-3);text-align:center">${f}</div></div>`).join('')}</div></div>
   <div class="sec"><div class="sec-h">我的作证 <small>积分可兑装备券 / 解锁精准鱼情</small></div>${(APP.subs.length?APP.subs:[{t:'昨天',n:'温榆河·马坊桥段',a:'钓友说的对',p:60},{t:'11/20',n:'潮白河·苏庄闸桥亲水垂钓区',a:'能钓',p:30}]).map(s=>`<div class="list-i"><div class="ic" style="color:var(--s-bounty)">${ic('flag','s18')}</div><div style="flex:1"><div style="font-weight:700">${s.n}</div><div style="font-size:11px;color:var(--ink-3)">${s.t} · ${s.a} · 待复核</div></div><b class="num" style="color:var(--s-bounty)">+${s.p}</b></div>`).join('')}</div>
   <div class="sec"><div class="sec-h">设置</div>
     <div class="list-i"><div class="ic">${ic('sun','s18')}</div><div style="flex:1">户外强光模式<div style="font-size:11px;color:var(--ink-3)">日光下高对比，钓位上也看得清</div></div><button class="switch ${document.documentElement.dataset.theme==='day'?'on':''}" onclick="toggleTheme()"></button></div>
     <div class="list-i"><div class="ic">${ic('speaker','s18')}</div><div style="flex:1">阿汐播报音色<div style="font-size:11px;color:var(--ink-3)">${(window.speechSynthesis&&pickVoice()||{}).name||'未检测到中文女声'}</div></div><button class="btn sm ghost" onclick="speak('我是阿汐，今天北风三级，气压平稳，早上七点到十点口最好。')">试听</button></div>
     <div class="list-i"><div class="ic">${ic('doc','s18')}</div><div style="flex:1">数据说明<div style="font-size:11px;color:var(--ink-3)">${D.meta.spots} 钓位 · ${D.meta.zones} 区域 · ${D.meta.evidence} 证据 · ${D.meta.conflicts} 冲突 · ${D.meta.tasks} 任务 · 生成于 ${D.meta.generated}</div></div></div></div></div>`;}
function toggleTheme(){const h=document.documentElement;h.dataset.theme=h.dataset.theme==='day'?'':'day';renderMe();toast(h.dataset.theme==='day'?'已切换户外强光模式':'已切换深海夜航模式');}

/* ---------- 启动 ---------- */
window.addEventListener('DOMContentLoaded',()=>{
  $$('.axi-img').forEach(i=>i.src=IMG.axi);
  const t=new Date();$('#clock').textContent=t.toTimeString().slice(0,5);
  $('#chips').innerHTML=[['all','全部',''],['tai','台钓','bobber'],['lure','路亚','lure'],['cast','岸投','cast'],['boat','船钓铁板','boat'],['rock','矶钓','rock'],['wild','野钓',''],['pay','黑坑','coin']].map(([k,t,i])=>`<button class="chip glass ${k==='all'?'on':''}" data-f="${k}" onclick="setFilter('${k}')">${i?ic(i,'s14'):''}${t}</button>`).join('')
    +`<button class="chip glass" data-t="onlyOk" onclick="toggle('onlyOk')">${ic('check','s14')}只看能去</button><button class="chip glass gold" data-t="onlyBounty" onclick="toggle('onlyBounty')">${ic('bounty','s14')}悬赏</button>`;
  initMap();renderBrief();
  const q=new URLSearchParams(location.search);if(q.get('tab'))go(q.get('tab'));if(q.get('city'))setTimeout(()=>flyCity(q.get('city')),300);
  if(q.get('zone'))setTimeout(()=>openZone(D.zones.find(z=>z.i===q.get('zone')),true),1800);
  if(q.get('spot'))setTimeout(()=>{const s=D.spots.find(x=>x.i===q.get('spot'));selectSpot(s,s.mk);},1800);
  if(q.get('sheet')==='legend')setTimeout(openLegend,800);if(q.get('fam')){FAM_SEG=q.get('fam');renderFam();}
  if(q.get('theme'))document.documentElement.dataset.theme=q.get('theme');
  if(q.get('wxl'))setTimeout(()=>wxLayer(q.get('wxl')),500);
  if(q.get('ask'))setTimeout(()=>ask(q.get('ask')),600);
});
