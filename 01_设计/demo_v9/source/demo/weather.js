/* ==========================================================
   阿汐看天 · Windy 级风场引擎（Canvas2D 版，零依赖）
   1) 网格数据：Open-Meteo 多点批量（forecast + marine），WGS84 规则经纬网格
   2) 标量层：低分辨率逐像素双线性插值 + 色带 LUT → 平滑放大（Windy 同款思路）
   3) 粒子层：屏幕空间速度场 + 粒子平流 + destination-in 拖尾衰减
   4) 时间轴：逐小时帧之间线性插值，播放时平滑过渡
   5) 等压线：Marching Squares；鱼口指数层：阿汐独有的“钓鱼语义层”
   ========================================================== */
(function(){
const RAMPS={
  wind:[[0,'#1b2470'],[2,'#1f5fb0'],[4,'#139ccc'],[6,'#22c9b0'],[8,'#7de06a'],[10,'#e6e45a'],[13,'#ffb547'],[16,'#ff6b4a'],[20,'#e0407a'],[26,'#9b4dff']],
  temp:[[-25,'#5a2fb8'],[-15,'#3d4fd6'],[-5,'#2a8de0'],[0,'#2bb6e6'],[8,'#2fd0b0'],[15,'#8fdc5a'],[22,'#f0d24a'],[28,'#ff9a3d'],[34,'#ff5a4a'],[40,'#c4204f']],
  pres:[[990,'#3a1f8f'],[1000,'#2f4fc0'],[1008,'#2187c9'],[1014,'#1fb5b0'],[1020,'#56c97a'],[1026,'#c8d65a'],[1032,'#f0a83c'],[1040,'#e8603a']],
  wave:[[0,'#0d2a66'],[.3,'#1650b8'],[.6,'#1d8fdc'],[1,'#22c3e6'],[1.5,'#3be8a0'],[2,'#ffd166'],[3,'#ff8a3d'],[4.5,'#ff4d6d'],[7,'#a43bff']],
  rain:[[0,'rgba(0,0,0,0)'],[.1,'rgba(47,140,255,.35)'],[.5,'#2f8cff'],[1.5,'#2fd5ff'],[3,'#3be8a0'],[6,'#ffd166'],[10,'#ff7a3d'],[20,'#ff3d6d']],
  fish:[[0,'#1a1748'],[25,'#2b2f8a'],[45,'#2160b8'],[58,'#1fa7c4'],[70,'#2fe0a8'],[82,'#c8f06a'],[90,'#ffd166'],[100,'#ff7a3d']]
};
const UNITS={wind:'m/s',temp:'°C',pres:'hPa',wave:'m',rain:'mm/h',fish:'分'};
function hex2rgba(c){ if(c.startsWith('rgba')){const m=c.match(/[\d.]+/g);return [+m[0],+m[1],+m[2],Math.round(+m[3]*255)];}
  const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255,255];}
function buildLUT(name){const r=RAMPS[name],lo=r[0][0],hi=r[r.length-1][0],lut=new Uint8ClampedArray(256*4);
  for(let k=0;k<256;k++){const v=lo+(hi-lo)*k/255;let j=0;while(j<r.length-2&&v>r[j+1][0])j++;
    const a=hex2rgba(r[j][1]),b=hex2rgba(r[j+1][1]),t=Math.max(0,Math.min(1,(v-r[j][0])/(r[j+1][0]-r[j][0])));
    for(let q=0;q<4;q++)lut[k*4+q]=a[q]+(b[q]-a[q])*t;}
  return {lut,lo,hi};}
const LUTS={};Object.keys(RAMPS).forEach(k=>LUTS[k]=buildLUT(k));
function rampCSS(name){const r=RAMPS[name];const lo=r[0][0],hi=r[r.length-1][0];return 'linear-gradient(90deg,'+r.map(([v,c])=>`${c} ${((v-lo)/(hi-lo)*100).toFixed(1)}%`).join(',')+')';}

/* —— 钓鱼语义：鱼口指数（规则引擎，0 token）—— */
function fishIndex(p,p6,w,t,r,hour){let s=48;const dp=p-p6,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  s+=dp<-1?cl(12+(dp+1)*13,-28,12):dp<=1?12:cl(12-(dp-1)*6,-6,12);
  s+=w<1?-6+16*w:w<=5?10:cl(10-(w-5)*4.3,-34,10);
  s+=t<0?-24:t<12?-24+t*2:t<16?(t-12)*1.5:t<=26?6:cl(6-(t-26)*2.5,-14,6);
  s+=r<1?r*5:cl(5-(r-1)*5.25,-16,5);
  if((hour>=5&&hour<=9)||(hour>=16&&hour<=19))s+=10;else if(hour<=3)s-=6;
  return Math.max(0,Math.min(100,s));}
function fishLabel(v){return v>=90?'爆口':v>=75?'好口':v>=58?'有口':v>=40?'一般':'难口';}
function beaufort(ms){const t=[.3,1.6,3.4,5.5,8,10.8,13.9,17.2,20.8,24.5,28.5,32.7];let b=0;while(b<t.length&&ms>=t[b])b++;return b;}
function dir8(deg){return ['北','东北','东','东南','南','西南','西','西北'][Math.round(((deg%360)+360)%360/45)%8];}

const WX={layer:'wind',t:0,data:null,playing:false,dirty:true,particlesOn:true,listeners:[]};
WX.RAMPS=RAMPS;WX.fishIndex=fishIndex;WX.UNITS=UNITS;WX.rampCSS=rampCSS;WX.fishLabel=fishLabel;WX.beaufort=beaufort;WX.dir8=dir8;

WX.init=function(map){
  WX.map=map;
  const pane=map.createPane('wx');pane.style.zIndex=350;pane.style.pointerEvents='none';
  WX.ov=document.createElement('canvas');WX.ov.id='wxOverlay';
  WX.pc=document.createElement('canvas');WX.pc.id='wxCanvas';
  pane.appendChild(WX.ov);pane.appendChild(WX.pc);
  WX.low=document.createElement('canvas');
  const resize=()=>{const s=map.getSize();WX.W=s.x;WX.H=s.y;const dpr=Math.min(2,window.devicePixelRatio||1);WX.dpr=dpr;
    [WX.ov,WX.pc].forEach(c=>{c.width=s.x*dpr;c.height=s.y*dpr;c.style.width=s.x+'px';c.style.height=s.y+'px';});
    WX.low.width=Math.ceil(s.x/4);WX.low.height=Math.ceil(s.y/4);WX.dirty=true;WX.resetParticles();};
  WX.resize=resize;
  const reposition=()=>{const p=map.containerPointToLayerPoint([0,0]);L.DomUtil.setPosition(WX.ov,p);L.DomUtil.setPosition(WX.pc,p);};
  map.on('move zoom',()=>{reposition();WX.dirty=true;WX.clearTrails=true;});
  map.on('zoomstart',()=>{WX.hideP=true;});
  map.on('moveend zoomend',()=>{WX.hideP=false;reposition();WX.dirty=true;WX.resetParticles();WX.maybeRefetch();});
  map.on('resize',resize);
  resize();reposition();
  requestAnimationFrame(WX.frame);
};

/* —— 数据：规则网格批量请求 —— */
WX.fetchGrid=async function(b){
  const nx=13,ny=18,padLat=(b.getNorth()-b.getSouth())*.35,padLon=(b.getEast()-b.getWest())*.35;
  const S=Math.max(-80,b.getSouth()-padLat),N=Math.min(80,b.getNorth()+padLat),Wl=b.getWest()-padLon,E=b.getEast()+padLon;
  const lats=[],lons=[];for(let j=0;j<ny;j++)lats.push(N-(N-S)*j/(ny-1));for(let i=0;i<nx;i++)lons.push(Wl+(E-Wl)*i/(nx-1));
  const qa=[],qo=[];lats.forEach(la=>lons.forEach(lo=>{qa.push(la.toFixed(3));qo.push(lo.toFixed(3));}));
  WX.emit('loading');
  const base=`latitude=${qa.join(',')}&longitude=${qo.join(',')}&timezone=Asia%2FShanghai&past_hours=6&forecast_hours=72`;
  let ok=true,fc,mr;
  try{
    const [r1,r2]=await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?${base}&hourly=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,precipitation&wind_speed_unit=ms`),
      fetch(`https://marine-api.open-meteo.com/v1/marine?${base}&hourly=wave_height,wave_period,sea_level_height_msl`).catch(()=>null)]);
    fc=await r1.json(); if(!Array.isArray(fc))fc=[fc];
    if(r2&&r2.ok){mr=await r2.json();if(!Array.isArray(mr))mr=[mr];}
    if(fc.error||!fc[0].hourly)throw new Error('bad');
  }catch(e){ok=false;}
  WX.lastFetch=Date.now();
  if(!ok&&WX.data&&!WX.data.sim){WX.data.stale=true;WX.emit('data');return;} /* 限流/断网：保留上一份真实网格，不用模拟场覆盖 */
  const D={nx,ny,lats,lons,S,N,W:Wl,E,sim:!ok,bounds:b,zoom:WX.map.getZoom()};
  if(ok){
    const times=fc[0].hourly.time;D.times=times;const T=times.length,n=nx*ny;
    const mk=()=>Array.from({length:T},()=>new Float32Array(n));
    D.u=mk();D.v=mk();D.spd=mk();D.temp=mk();D.pres=mk();D.rain=mk();D.gust=mk();D.wave=mk();D.wper=mk();D.sea=mk();D.fish=mk();D.dir=mk();
    for(let k=0;k<n;k++){const h=fc[k].hourly;const m=mr&&mr[k]&&mr[k].hourly;
      for(let t=0;t<T;t++){const s=h.wind_speed_10m[t]??0,d=h.wind_direction_10m[t]??0,rad=d*Math.PI/180;
        D.spd[t][k]=s;D.dir[t][k]=d;D.u[t][k]=-s*Math.sin(rad);D.v[t][k]=-s*Math.cos(rad);
        D.temp[t][k]=h.temperature_2m[t]??NaN;D.pres[t][k]=h.pressure_msl[t]??NaN;D.rain[t][k]=h.precipitation[t]??0;D.gust[t][k]=h.wind_gusts_10m[t]??s;
        D.wave[t][k]=m&&m.wave_height[t]!=null?m.wave_height[t]:NaN;D.wper[t][k]=m&&m.wave_period[t]!=null?m.wave_period[t]:NaN;D.sea[t][k]=m&&m.sea_level_height_msl&&m.sea_level_height_msl[t]!=null?m.sea_level_height_msl[t]:NaN;}}
    for(let t=0;t<T;t++){const hr=+times[t].slice(11,13);for(let k=0;k<n;k++){const p6=D.pres[Math.max(0,t-6)][k];
      D.fish[t][k]=fishIndex(D.pres[t][k],p6,D.spd[t][k],D.temp[t][k],D.rain[t][k],hr);}}
  }else{ /* 离线降级：程序化气旋场，明确标注“模拟” */
    const T=78,n=nx*ny,now=new Date();D.times=[];for(let t=0;t<T;t++){const d=new Date(now.getTime()+(t-6)*3600e3);D.times.push(d.toISOString().slice(0,13)+':00');}
    const mk=()=>Array.from({length:T},()=>new Float32Array(n));
    D.u=mk();D.v=mk();D.spd=mk();D.temp=mk();D.pres=mk();D.rain=mk();D.gust=mk();D.wave=mk();D.wper=mk();D.sea=mk();D.fish=mk();D.dir=mk();
    for(let t=0;t<T;t++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,cx=nx*.3+t*.05,cy=ny*.5,dx=i-cx,dy=j-cy,r=Math.hypot(dx,dy)+.6;
      const u=(-dy/r)*9*Math.exp(-r/6)+3,v=(dx/r)*9*Math.exp(-r/6)-1;D.u[t][k]=u;D.v[t][k]=-v;const s=Math.hypot(u,v);D.spd[t][k]=s;D.dir[t][k]=(Math.atan2(-u,v)*180/Math.PI+360)%360;
      D.pres[t][k]=1012+r*1.6;D.temp[t][k]=4+j*1.4+3*Math.sin((t%24)/24*6.28);D.rain[t][k]=Math.max(0,3-r*.6);D.gust[t][k]=s*1.4;D.wave[t][k]=i>nx*.6?s*.18:NaN;D.wper[t][k]=6;D.sea[t][k]=Math.sin(t/12.4*6.28)*.9;
      D.fish[t][k]=fishIndex(D.pres[t][k],D.pres[Math.max(0,t-6)][k],s,D.temp[t][k],D.rain[t][k],(now.getHours()+t)%24);}
  }
  // 海陆掩膜 + 邻域外推：让浪/潮在海岸处平滑过渡，而不是锯齿
  {const n=nx*ny;D.mask=new Float32Array(n);for(let k=0;k<n;k++)D.mask[k]=isNaN(D.wave[Math.min(6,D.wave.length-1)][k])?0:1;
   const fill=A=>{for(let it=0;it<6;it++){const B=A.slice();for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(!isNaN(A[k]))continue;let s=0,c=0;
     [[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=nx||jj>=ny)return;const v=A[jj*nx+ii];if(!isNaN(v)){s+=v;c++;}});if(c)B[k]=s/c;}A.set(B);}};
   ['wave','wper','sea'].forEach(f=>D[f].forEach(fill));}
  const nowH=new Date();const key=`${nowH.getFullYear()}-${String(nowH.getMonth()+1).padStart(2,'0')}-${String(nowH.getDate()).padStart(2,'0')}T${String(nowH.getHours()).padStart(2,'0')}`;
  let idx=D.times.findIndex(x=>x.startsWith(key));if(idx<0)idx=6;D.nowIdx=idx;
  const keepT=WX.data?WX.t:idx;WX.data=D;WX.t=Math.min(keepT,D.times.length-1);WX.dirty=true;WX.resetParticles();WX.emit('data');
};
WX.maybeRefetch=function(){if(!WX.data||WX.loadingNow)return;const b=WX.map.getBounds(),D=WX.data;
  const inside=b.getSouth()>=D.S&&b.getNorth()<=D.N&&b.getWest()>=D.W&&b.getEast()<=D.E;
  if(!inside||Math.abs(WX.map.getZoom()-D.zoom)>=2){clearTimeout(WX._rt);const wait=Math.max(350,45000-(Date.now()-(WX.lastFetch||0)));/* Open-Meteo 免费额度按格点计数：两次网格请求至少间隔 45s */
    WX._rt=setTimeout(async()=>{WX.loadingNow=true;await WX.fetchGrid(WX.map.getBounds());WX.loadingNow=false;},wait);if(wait>350)WX.emit('queued');}};

/* —— 采样：空间双线性 + 时间线性 —— */
function sampleArr(arr,D,la,lo){const fx=(lo-D.W)/(D.E-D.W)*(D.nx-1),fy=(D.N-la)/(D.N-D.S)*(D.ny-1);
  if(fx<0||fy<0||fx>D.nx-1||fy>D.ny-1)return NaN;const i=Math.min(D.nx-2,Math.floor(fx)),j=Math.min(D.ny-2,Math.floor(fy)),a=fx-i,b=fy-j;
  const k=j*D.nx+i,v00=arr[k],v10=arr[k+1],v01=arr[k+D.nx],v11=arr[k+D.nx+1];
  if(isNaN(v00)||isNaN(v10)||isNaN(v01)||isNaN(v11)){let s=0,w=0;[[v00,(1-a)*(1-b)],[v10,a*(1-b)],[v01,(1-a)*b],[v11,a*b]].forEach(([v,ww])=>{if(!isNaN(v)){s+=v*ww;w+=ww;}});return w>.35?s/w:NaN;}
  return v00*(1-a)*(1-b)+v10*a*(1-b)+v01*(1-a)*b+v11*a*b;}
WX.sample=function(field,la,lo,t){const D=WX.data;if(!D)return NaN;t=t??WX.t;const t0=Math.floor(t),t1=Math.min(D.times.length-1,t0+1),f=t-t0;
  const a=sampleArr(D[field][t0],D,la,lo),b=sampleArr(D[field][t1],D,la,lo);return isNaN(a)?b:isNaN(b)?a:a+(b-a)*f;};
const FIELD={wind:'spd',temp:'temp',pres:'pres',wave:'wave',rain:'rain',fish:'fish'};

/* —— 标量层渲染 —— */
WX.drawOverlay=function(){const D=WX.data,map=WX.map;if(!D)return;const lw=WX.low.width,lh=WX.low.height,lctx=WX.low.getContext('2d');
  const img=lctx.createImageData(lw,lh),px=img.data,{lut,lo,hi}=LUTS[WX.layer],fld=FIELD[WX.layer];
  const t0=Math.floor(WX.t),t1=Math.min(D.times.length-1,t0+1),f=WX.t-t0,A0=D[fld][t0],A1=D[fld][t1];
  const tl=map.containerPointToLatLng([0,0]),br=map.containerPointToLatLng([WX.W,WX.H]);
  const lats=new Float32Array(lh);for(let y=0;y<lh;y++)lats[y]=map.containerPointToLatLng([0,y*4+2]).lat;
  const vals=WX.vals=new Float32Array(lw*lh);const isWave=WX.layer==='wave';
  for(let y=0;y<lh;y++){const la=lats[y];for(let x=0;x<lw;x++){const lo2=tl.lng+(br.lng-tl.lng)*(x*4+2)/WX.W;
    let a=sampleArr(A0,D,la,lo2),b=sampleArr(A1,D,la,lo2);let v=isNaN(a)?b:isNaN(b)?a:a+(b-a)*f;vals[y*lw+x]=v;const o=(y*lw+x)*4;
    let ma=1;if(isWave){const m=sampleArr(D.mask,D,la,lo2);ma=isNaN(m)?0:Math.max(0,Math.min(1,(m-.35)/.3));if(ma<=0){px[o+3]=0;continue;}}
    if(isNaN(v)){px[o+3]=0;continue;}let q=Math.round((v-lo)/(hi-lo)*255);q=q<0?0:q>255?255:q;
    px[o]=lut[q*4];px[o+1]=lut[q*4+1];px[o+2]=lut[q*4+2];px[o+3]=lut[q*4+3]*ma;}}
  lctx.putImageData(img,0,0);
  const ctx=WX.ov.getContext('2d');ctx.setTransform(WX.dpr,0,0,WX.dpr,0,0);ctx.clearRect(0,0,WX.W,WX.H);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=WX.layer==='rain'?.9:.72;ctx.drawImage(WX.low,0,0,lw*4,lh*4);ctx.globalAlpha=1;
  if(WX.layer==='pres')WX.drawIsobars(ctx,vals,lw,lh);
  // 屏幕速度场（10px 网格）
  const g=10,gw=Math.ceil(WX.W/g)+1,gh=Math.ceil(WX.H/g)+1,vx=new Float32Array(gw*gh),vy=new Float32Array(gw*gh);
  const U0=D.u[t0],U1=D.u[t1],V0=D.v[t0],V1=D.v[t1];
  for(let y=0;y<gh;y++){const la=map.containerPointToLatLng([0,y*g]).lat;for(let x=0;x<gw;x++){const lo2=tl.lng+(br.lng-tl.lng)*(x*g)/WX.W;
    const u=sampleArr(U0,D,la,lo2)*(1-f)+sampleArr(U1,D,la,lo2)*f,v=sampleArr(V0,D,la,lo2)*(1-f)+sampleArr(V1,D,la,lo2)*f;vx[y*gw+x]=isNaN(u)?0:u;vy[y*gw+x]=isNaN(v)?0:-v;}}
  WX.vf={g,gw,gh,vx,vy};
};
WX.drawIsobars=function(ctx,vals,lw,lh){const step=2;let mn=1e9,mx=-1e9;for(const v of vals){if(!isNaN(v)){mn=Math.min(mn,v);mx=Math.max(mx,v);}}
  ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;ctx.font='600 10px -apple-system,PingFang SC';ctx.fillStyle='#fff';
  for(let lev=Math.ceil(mn/step)*step;lev<=mx;lev+=step){ctx.beginPath();let lastLbl=-1e9,cnt=0;
    for(let y=0;y<lh-1;y++)for(let x=0;x<lw-1;x++){const a=vals[y*lw+x],b=vals[y*lw+x+1],c=vals[(y+1)*lw+x+1],d=vals[(y+1)*lw+x];
      const code=(a>lev?8:0)|(b>lev?4:0)|(c>lev?2:0)|(d>lev?1:0);if(code===0||code===15)continue;
      const ip=(p,q)=>(lev-p)/(q-p);const T=[x+ip(a,b),y],R=[x+1,y+ip(b,c)],B=[x+ip(d,c),y+1],Lf=[x,y+ip(a,d)];
      const segs={1:[Lf,B],2:[B,R],3:[Lf,R],4:[T,R],5:[Lf,T,B,R],6:[T,B],7:[Lf,T],8:[Lf,T],9:[T,B],10:[Lf,B,T,R],11:[T,R],12:[Lf,R],13:[B,R],14:[Lf,B]}[code];
      for(let s=0;s<segs.length;s+=2){ctx.moveTo(segs[s][0]*4+2,segs[s][1]*4+2);ctx.lineTo(segs[s+1][0]*4+2,segs[s+1][1]*4+2);}
      cnt++;if(cnt-lastLbl>260&&x>4&&y>4){lastLbl=cnt;ctx.save();ctx.fillText(lev,x*4+4,y*4);ctx.restore();}}
    ctx.stroke();}};

/* —— 粒子 —— */
WX.resetParticles=function(){const n=Math.round((WX.W*WX.H)/170);WX.parts=[];for(let i=0;i<n;i++)WX.parts.push(WX.spawn({}));const c=WX.pc&&WX.pc.getContext('2d');c&&c.clearRect(0,0,WX.pc.width,WX.pc.height);};
WX.spawn=p=>{p.x=Math.random()*WX.W;p.y=Math.random()*WX.H;p.age=Math.random()*90|0;p.max=60+Math.random()*60|0;return p;};
function vel(x,y){const F=WX.vf;if(!F)return[0,0];const fx=x/F.g,fy=y/F.g,i=Math.floor(fx),j=Math.floor(fy);if(i<0||j<0||i>=F.gw-1||j>=F.gh-1)return[0,0];
  const a=fx-i,b=fy-j,k=j*F.gw+i;const L=(A)=>A[k]*(1-a)*(1-b)+A[k+1]*a*(1-b)+A[k+F.gw]*(1-a)*b+A[k+F.gw+1]*a*b;return[L(F.vx),L(F.vy)];}
WX.frame=function(){requestAnimationFrame(WX.frame);if(!WX.active||!WX.data)return;
  if(WX.playing){WX.t+=0.035;if(WX.t>=WX.data.times.length-1)WX.t=WX.data.nowIdx;WX.dirty=true;WX.emit('time');}
  if(WX.dirty){WX.drawOverlay();WX.dirty=false;WX.emit('render');}
  const ctx=WX.pc.getContext('2d');ctx.setTransform(WX.dpr,0,0,WX.dpr,0,0);
  if(WX.hideP||!WX.particlesOn){ctx.clearRect(0,0,WX.W,WX.H);return;}
  if(WX.clearTrails){ctx.clearRect(0,0,WX.W,WX.H);WX.clearTrails=false;}
  ctx.globalCompositeOperation='destination-in';ctx.fillStyle='rgba(0,0,0,.90)';ctx.fillRect(0,0,WX.W,WX.H);ctx.globalCompositeOperation='source-over';
  const k=0.22,isWind=WX.layer==='wind';ctx.lineWidth=isWind?1.25:1;ctx.strokeStyle=isWind?'rgba(255,255,255,.82)':'rgba(255,255,255,.45)';ctx.beginPath();
  for(const p of WX.parts){const [vx,vy]=vel(p.x,p.y);const nx=p.x+vx*k,ny=p.y+vy*k;
    if(p.age++>p.max||nx<0||ny<0||nx>WX.W||ny>WX.H||(Math.abs(vx)+Math.abs(vy))<.05){WX.spawn(p);p.age=0;continue;}
    ctx.moveTo(p.x,p.y);ctx.lineTo(nx,ny);p.x=nx;p.y=ny;}
  ctx.stroke();};

/* —— 读数 & 阿汐解读 —— */
WX.read=function(la,lo,t){const D=WX.data;if(!D)return null;t=t??WX.t;const S=f=>WX.sample(f,la,lo,t);
  const u=S('u'),v=S('v'),spd=Math.hypot(u,v),dirFrom=(Math.atan2(-u,-v)*180/Math.PI+360)%360;
  const p=S('pres'),p6=WX.sample('pres',la,lo,Math.max(0,t-6)),onSea=sampleArr(D.mask,D,la,lo)>.5,wave=onSea?S('wave'):NaN,wper=S('wper');
  const r={spd,dir:dirFrom,bf:beaufort(spd),gust:S('gust'),temp:S('temp'),pres:p,dp:p-p6,rain:S('rain'),wave,wper,fish:S('fish'),time:D.times[Math.round(t)]};
  // 潮汐：从海面高度序列中寻找未来 24h 极值
  if(onSea&&!isNaN(S('sea'))){const hs=[];for(let h=Math.round(t);h<Math.min(D.times.length,Math.round(t)+26);h++)hs.push([h,WX.sample('sea',la,lo,h)]);
    const hi=[],lw=[];for(let q=1;q<hs.length-1;q++){if(hs[q][1]>hs[q-1][1]&&hs[q][1]>=hs[q+1][1])hi.push(D.times[hs[q][0]].slice(11,16));if(hs[q][1]<hs[q-1][1]&&hs[q][1]<=hs[q+1][1])lw.push(D.times[hs[q][0]].slice(11,16));}
    r.tide={hi:hi.slice(0,2),lo:lw.slice(0,2),rising:hs.length>1&&hs[1][1]>hs[0][1]};}
  return r;};
WX.interpret=function(r){if(!r)return'';const parts=[];
  const dpT=r.dp>1?'稳升':r.dp<-1.5?'在掉':'平稳';
  parts.push(`${dir8(r.dir)}风 ${r.bf} 级，气压 ${Math.round(r.pres)} ${dpT}`);
  if(r.dp<-1.5)parts.push('降压前鱼会闹一阵再停口，抓紧前两小时');
  else if(r.fish>=75)parts.push('窗口很好，早晚两头别错过');
  else if(r.fish<40)parts.push('今天口难，选深水背风位、小钩细线');
  else parts.push('有口但不爆，选背风回水湾');
  if(!isNaN(r.wave)&&r.wave>=1.2)parts.push(`浪 ${r.wave.toFixed(1)} 米，矶钓岸投注意安全`);
  if(r.temp<6)parts.push('体感冷，冲锋衣加抓绒');
  return parts.join('，')+'。';};
WX.on=(f)=>WX.listeners.push(f);WX.emit=(e)=>WX.listeners.forEach(f=>f(e));
window.WX=WX;
})();
