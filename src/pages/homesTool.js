// The homes map's working parts, as written for the standalone page (helper/scripts/property_whatif.html).
// React renders the markup once and never touches it again; this fills and drives it, and returns its clean-up.
export function start(urls) {
  let dead = false;
  const watchers = [], heard = [];
  const listen = (type, fn) => { document.addEventListener(type, fn); heard.push([type, fn]); };
  const label = new MutationObserver(()=>{for(const c of document.querySelectorAll('.nh .stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}});
  label.observe(document.querySelector('.nh'), {childList:true,subtree:true});
  watchers.push(label);

const DEF={pay:3500,rate:3,tenure:30,years:5,scen:'Base',sale:700000,owed:0,savings:0,reserve:30000,disc:0,comm:2,ltv:75,baths:['2','3'],minsq:1500,types:['HDB','Condo','Landed','EC'],minLease:0,showOdd:false,sort:'pay'};
const GROWTH={Bear:{HDB:-1,EC:1,Condo:.5,Landed:1},Base:{HDB:1.5,EC:3.5,Condo:3,Landed:3.5},Bull:{HDB:3.5,EC:5.5,Condo:5,Landed:6}};
const BANDS=[2500,3000,3500,4000],BCOL=['--b1','--b2','--b3','--b4'];
const TIERS=[[0,.01],[180000,.02],[360000,.03],[1000000,.04],[1500000,.05],[3000000,.06]];
const FEES={gst:.09,saleLegal:2500,buy:3500};
const $=id=>document.getElementById(id);
const BATHS=['1','2','3','4+'];
const topYr=h=>h.b?`(TOP ${h.b})`:'(TOP not stated)';
const bathKey=n=>n>=4?'4+':String(Math.max(1,n||0));
const bathWords=()=>{const b=S.baths;if(b.length===BATHS.length)return 'any number of';return b.length===1?b[0]:b.slice(0,-1).join(', ')+' or '+b[b.length-1]};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sgd=v=>'S$'+Math.round(v).toLocaleString('en-SG');
const sgdK=v=>v>=1e6?'S$'+(v/1e6).toFixed(2)+'M':'S$'+Math.round(v/1000)+'K';
let S=Object.assign({},DEF,{g:{...GROWTH.Base}});
try{const saved=JSON.parse(localStorage.getItem('nexthome')||'null');if(saved){if(!Array.isArray(saved.baths))saved.baths=saved.baths==='lt3'?['1','2']:['3','4+'];if(saved.hideShort&&saved.minLease==null)saved.minLease=60;delete saved.hideShort;S=Object.assign(S,saved)}}catch(e){}
let L=[],MAP=null,shown=40,sel=null,vb=null,snap='';

const bsd=p=>TIERS.reduce((t,[from],i)=>t+(p>from?(p-from)*(TIERS[i][1]-(i?TIERS[i-1][1]:0)):0),0);
const factor=()=>{const i=S.rate/1200,n=S.tenure*12;return i?(1-(1+i)**-n)/i:n};
const cash=()=>S.sale-S.owed-S.sale*S.comm/100*(1+FEES.gst)-FEES.saleLegal+S.savings-S.reserve-FEES.buy;
function maxPrice(pay){const c=cash(),loan=pay*factor(),ltv=S.ltv/100;let lo=0,hi=6e6;
  for(let k=0;k<60;k++){const m=(lo+hi)/2,b=bsd(m);if(m+b<=loan+c&&(1-ltv)*m+b<=c)lo=m;else hi=m}return lo}
const moveYear=()=>+snap.slice(0,4)+S.years;
function calc(h){const left=h.te>=9999?Infinity:(h.b?h.te-(moveYear()-h.b):h.te);
  const g=(S.g[h.s]??3)/100+(left<60?-.01:left<70?-.005:0);
  const P=h.p*(1-S.disc/100)*(1+g)**S.years,B=bsd(P),loan=Math.max(0,P+B-cash());
  const short=loan>S.ltv/100*P,pay=loan/factor();
  const band=BANDS.findIndex(b=>pay<=b);
  return {left,P,pay,short,band,fits:!short&&pay<=S.pay}}

function seg(id,opts,key,fmt){$(id).innerHTML=opts.map(o=>`<button type="button" data-v="${esc(o)}" aria-pressed="${S[key]==o}">${esc(fmt?fmt(o):o)}</button>`).join('');
  $(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;S[key]=isNaN(v)?v:+v;
    if(key==='scen')S.g={...GROWTH[v]};shown=40;sync();update()}}
const ranges={rate:v=>v.toFixed(1)+'%',tenure:v=>v+' years',years:v=>v+(v>1?' years':' year'),sale:sgdK,owed:sgdK,savings:sgdK,minsq:v=>v.toLocaleString('en-SG')+' sqft',minLease:v=>v?v+' years':'Any'};
const nums=['reserve','disc','comm','ltv'];
function sync(){for(const k in ranges){$(k).value=S[k];$(k+'O').textContent=ranges[k](S[k])}
  for(const k of nums)$(k).value=S[k];for(const k in S.g)$('g'+k).value=S.g[k];
  $('showOdd').checked=S.showOdd;
  for(const id of ['pay','scen','sort'])for(const b of $(id).querySelectorAll('button'))b.setAttribute('aria-pressed',String(S[id]==b.dataset.v));
  for(const b of $('baths').querySelectorAll('button'))b.setAttribute('aria-pressed',String(S.baths.includes(b.dataset.v)));
  for(const c of $('types').querySelectorAll('input'))c.checked=S.types.includes(c.value);
  $('scenNote').textContent=`HDB ${S.g.HDB}% · condo ${S.g.Condo}% · landed ${S.g.Landed}% · EC ${S.g.EC}%`}

function update(){
  try{localStorage.setItem('nexthome',JSON.stringify(S))}catch(e){}
  const mp=maxPrice(S.pay),my=moveYear();
  $('fMax').textContent=sgdK(mp);$('fMaxL').textContent=`Highest price in ${my} at ${sgd(S.pay)} a month`;
  $('fCondo').textContent=sgdK(mp/(1-S.disc/100)/(1+S.g.Condo/100)**S.years);
  $('fHdb').textContent=sgdK(mp/(1-S.disc/100)/(1+S.g.HDB/100)**S.years);
  $('fCash').textContent=sgdK(cash());$('thMove').textContent='Price in '+my;
  const pool=L.filter(h=>S.baths.includes(bathKey(h.ba))&&h.sq>=S.minsq&&S.types.includes(h.s)).map(h=>({h,c:calc(h)})).filter(r=>r.c.left>=S.minLease&&(S.showOdd||!r.h.w));
  const fit=pool.filter(r=>r.c.fits);
  $('finding').textContent=`${fit.length} of ${pool.length} homes fit ${sgd(S.pay)} a month at ${S.rate.toFixed(1)}%`;
  $('lede').textContent=`Homes of ${S.minsq.toLocaleString('en-SG')}+ sqft with ${bathWords()} bathrooms, their asking prices grown to ${my} and paid for with the sale of your current home and a ${S.tenure}-year loan.`;
  const inb=BANDS.filter(b=>b<=S.pay),counts=inb.map((b,i)=>pool.filter(r=>r.c.fits&&r.c.band===i).length),over=pool.length-counts.reduce((a,b)=>a+b,0),top=Math.max(1,...counts,over);
  $('legend').innerHTML=inb.map((b,i)=>`<span><i class="sw" style="background:var(${BCOL[i]})"></i> Up to ${sgd(b)} a month</span><div class="bar" style="width:${counts[i]/top*100}%;background:var(${BCOL[i]})"></div><span class="n">${counts[i]}</span>`).join('')+
    `<span><i class="sw" style="background:var(--over)"></i> Over ${sgd(S.pay)} or short of cash</span><div class="bar" style="width:${over/top*100}%;background:var(--over)"></div><span class="n">${over}</span>`;
  drawDots(pool);
  $('chip').innerHTML=`<b>${esc($('finding').textContent)}</b>`+inb.map((b,i)=>`<span style="white-space:nowrap"><i class="sw" style="background:var(${BCOL[i]});margin:0 4px 0 0"></i>${esc('S$'+b/1000+'K')} </span>`).join(' ')+`<span style="white-space:nowrap"><i class="sw" style="background:var(--over);margin:0 4px 0 0"></i>over</span>`;
  const key={pay:r=>r.c.pay,ask:r=>r.h.p,size:r=>-r.h.sq,psf:r=>r.h.p/r.h.sq}[S.sort];
  fit.sort((a,b)=>key(a)-key(b));
  $('listTitle').textContent=fit.length?`${fit.length} homes that fit`:'No homes fit these settings';
  $('rows').innerHTML=fit.length?fit.slice(0,shown).map(({h,c})=>`<tr data-id="${esc(h.id)}" class="${sel===h.id?'on':''}"><td><div><b>${esc(h.t)}</b><small>${esc(h.d)}${h.m?' · '+esc(h.m):''}</small></div></td><td><div>${esc(h.k)}</div></td><td class="num"><div>${h.sq.toLocaleString('en-SG')} sqft<small>${h.bd} bed · ${h.ba} bath</small></div></td><td class="num"><div>${sgd(h.p)}<small>${sgd(h.p/h.sq)} psf</small></div></td><td class="num"><div>${sgd(c.P)}</div></td><td class="num"><div><b>${sgd(c.pay)}</b></div></td><td class="num"><div>${c.left===Infinity?'Freehold':Math.round(c.left)+' yrs'} ${topYr(h)}${c.left<60?'<small class="flag">Short lease</small>':''}${h.w?'<small class="flag">Check listing</small>':''}</div></td><td><div><a href="${esc(h.u)}" target="_blank" rel="noopener">Listing</a></div></td></tr>`).join(''):`<tr><td colspan="8" class="empty">Try a higher payment, a lower rate, more savings or a smaller size.</td></tr>`;
  $('more').hidden=fit.length<=shown;
  if(sel)showCard(L.find(h=>h.id===sel))}

function drawDots(pool){if(!MAP)return;const k=Math.max(vb.w/($('map').clientWidth||600),vb.h/($('map').clientHeight||400));
  const ord=[...pool].filter(r=>r.h.x!=null).sort((a,b)=>(b.c.fits?0:1)-(a.c.fits?0:1)||b.c.pay-a.c.pay);
  $('dots').innerHTML=ord.map(({h,c})=>{const on=sel===h.id,col=c.fits?`var(${BCOL[c.band]})`:'var(--over)';
    return `<circle class="dot" data-id="${esc(h.id)}" cx="${h.x}" cy="${h.y}" r="${(on?8:c.fits?5:3)*k}" fill="${col}"${on?' style="stroke:var(--sel);stroke-width:3"':''}><title>${esc(h.t)}</title></circle>`}).join('')}

function showCard(h){if(!h){$('card').hidden=true;return}const c=calc(h);
  $('card').innerHTML=`<b>${esc(h.t)}</b><span class="k">${esc(h.k)} · ${esc(h.d)}</span><br>${h.sq.toLocaleString('en-SG')} sqft · ${h.bd} bed · ${h.ba} bath · ${c.left===Infinity?'freehold':Math.round(c.left)+' years left in '+moveYear()} ${topYr(h)}<br>Asking ${sgd(h.p)} today → ${sgd(c.P)} in ${moveYear()}<br><b>${c.short?'Cash short of the downpayment':sgd(c.pay)+' a month'}</b>${h.w?'<span class="flag">'+esc(h.w.replace(/^Check: /,''))+'</span><br>':''}${h.m?'<span class="k">'+esc(h.m)+'</span><br>':''}<a href="${esc(h.u)}" target="_blank" rel="noopener">Open the listing on PropertyGuru</a>`;
  $('card').hidden=false}
function pick(id){sel=sel===id?null:id;update();if(!sel)$('card').hidden=true}

function setVB(){$('map').setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);update()}
function fit(){const W=$('map').clientWidth||600,H=$('map').clientHeight||400,r=Math.max(MAP.w/W,MAP.h/H)*1.04;
  vb={w:W*r,h:H*r};vb.x=(MAP.w-vb.w)/2;vb.y=(MAP.h-vb.h)/2;setVB()}
function zoom(f,cx,cy){cx??=vb.x+vb.w/2;cy??=vb.y+vb.h/2;const w=Math.min(Math.max(vb.w*f,40),MAP.w*2.5);const s=w/vb.w;
  vb={x:cx-(cx-vb.x)*s,y:cy-(cy-vb.y)*s,w,h:vb.h*s};setVB()}
const svg=$('map');
const toVB=e=>{const r=svg.getBoundingClientRect();return [vb.x+(e.clientX-r.left)/r.width*vb.w,vb.y+(e.clientY-r.top)/r.height*vb.h]};
let drag=null,pinch=null;const pts=new Map();
const setView=()=>svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
const spread=()=>{const [a,b]=[...pts.values()];return {d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
svg.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{svg.setPointerCapture(e.pointerId)}catch(err){}
  if(pts.size===1)drag={x:e.clientX,y:e.clientY,vx:vb.x,vy:vb.y,moved:false};
  else if(pts.size===2){const m=spread();pinch={d:m.d,vb:{...vb},mid:toVB({clientX:m.x,clientY:m.y})};if(drag)drag.moved=true}});
svg.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const r=svg.getBoundingClientRect();
  if(pinch&&pts.size>=2){const m=spread(),w=Math.min(Math.max(pinch.vb.w*pinch.d/m.d,40),MAP.w*2.5),h=pinch.vb.h*w/pinch.vb.w;
    vb={w,h,x:pinch.mid[0]-(m.x-r.left)/r.width*w,y:pinch.mid[1]-(m.y-r.top)/r.height*h};setView();return}
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
  if(drag.moved){vb.x=drag.vx-dx/r.width*vb.w;vb.y=drag.vy-dy/r.height*vb.h;setView()}});
const lift=e=>{if(!pts.delete(e.pointerId))return;
  if(pinch){if(pts.size<2){pinch=null;drag=null;update()}return}
  const d=drag;drag=null;if(!d||d.moved||e.type==='pointercancel')return;
  const t=document.elementFromPoint(e.clientX,e.clientY),id=t&&t.closest&&t.closest('.dot')?.dataset.id;
  if(id)pick(id);else if(sel){sel=null;$('card').hidden=true;update()}};
svg.addEventListener('pointerup',lift);svg.addEventListener('pointercancel',lift);
svg.addEventListener('wheel',e=>{e.preventDefault();const [x,y]=toVB(e);zoom(e.deltaY>0?1.2:1/1.2,x,y)},{passive:false});
let full=false;
const FULL_ON='<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',FULL_OFF='<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';
function showFull(on){full=on;const f=$('fig');$('zfull').setAttribute('aria-pressed',String(on));$('zfull').setAttribute('aria-label',on?'Leave full screen':'Full screen map');
  $('zfullI').innerHTML=on?FULL_OFF:FULL_ON;document.body.style.overflow=on&&f.classList.contains('full')?'hidden':'';requestAnimationFrame(()=>fit())}
function setFull(on){const f=$('fig');
  if(on){const css=()=>{f.classList.add('full');showFull(true)};
    try{const p=f.requestFullscreen&&f.requestFullscreen();if(p&&p.then)p.then(()=>showFull(true),css);else if(!p)css()}catch(e){css()}}
  else{f.classList.remove('full');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});showFull(false)}}
listen('fullscreenchange',()=>{if(!document.fullscreenElement&&full&&!$('fig').classList.contains('full'))showFull(false)});
listen('keydown',e=>{if(e.key==='Escape'&&full)setFull(false)});
$('zfull').onclick=()=>setFull(!full);
$('zin').onclick=()=>zoom(1/1.5);$('zout').onclick=()=>zoom(1.5);$('zfit').onclick=()=>fit();
$('rows').onclick=e=>{if(e.target.closest('a'))return;const tr=e.target.closest('tr[data-id]');if(tr){pick(tr.dataset.id);$('fig').scrollIntoView({block:'nearest',behavior:'smooth'})}};
$('more').onclick=()=>{shown+=40;update()};

seg('pay',BANDS,'pay',v=>'S$'+v/1000+'K');seg('scen',['Bear','Base','Bull'],'scen');$('baths').innerHTML=BATHS.map(v=>`<button type="button" data-v="${v}" aria-pressed="false">${v}</button>`).join('');
$('baths').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v,on=S.baths.includes(v);
  if(on&&S.baths.length===1)return;S.baths=on?S.baths.filter(x=>x!==v):BATHS.filter(x=>x===v||S.baths.includes(x));shown=40;sync();update()};
seg('sort',['pay','ask','size','psf'],'sort',v=>({pay:'Monthly',ask:'Price',size:'Size',psf:'PSF'}[v]));
$('types').innerHTML=['HDB','Condo','Landed','EC'].map(t=>`<label><input type="checkbox" value="${t}"> ${t}</label>`).join('');
$('types').onchange=()=>{S.types=[...$('types').querySelectorAll('input:checked')].map(c=>c.value);update()};
for(const k in ranges)$(k).oninput=()=>{S[k]=+$(k).value;$(k+'O').textContent=ranges[k](S[k]);update()};
for(const k of nums)$(k).oninput=()=>{const v=parseFloat($(k).value);if(!isNaN(v)){S[k]=v;update()}};
for(const k of ['HDB','Condo','Landed','EC'])$('g'+k).oninput=()=>{const v=parseFloat($('g'+k).value);if(!isNaN(v)){S.g[k]=v;$('scenNote').textContent=`HDB ${S.g.HDB}% · condo ${S.g.Condo}% · landed ${S.g.Landed}% · EC ${S.g.EC}% (edited)`;update()}};
$('showOdd').onchange=()=>{S.showOdd=$('showOdd').checked;update()};
$('reset').onclick=()=>{S=Object.assign({},DEF,{g:{...GROWTH.Base}});sel=null;shown=40;$('card').hidden=true;sync();update()};
const ro=new ResizeObserver(()=>{if(MAP&&vb)update()});ro.observe(svg);watchers.push(ro);

Promise.all([fetch(urls.listings).then(r=>r.json()),fetch(urls.map).then(r=>r.json())]).then(([d,m])=>{if(dead)return;
  L=d.listings;snap=d.date;MAP=m;$('oddN').textContent=L.filter(h=>h.w).length;
  $('areas').innerHTML=m.areas.map(a=>`<path class="area" d="${esc(a.d)}"><title>${esc(a.n)} · ${esc(a.r)}</title></path>`).join('');
  const dd=new Date(snap+'T00:00:00').toLocaleDateString('en-SG',{day:'numeric',month:'short',year:'numeric'});
  $('src').textContent=`Listings: PropertyGuru, cached ${dd} (${L.length} homes for sale, 1,500+ sqft, any number of bathrooms, asking S$500K–1.8M). Map: ${m.source}. Locations: OneMap.`;
  sync();fit()}).catch(()=>{$('finding').textContent='The listings could not be loaded';$('lede').textContent='Reload the page to try again.'});

  return () => {
    dead = true;
    for (const w of watchers) w.disconnect();
    for (const [type, fn] of heard) document.removeEventListener(type, fn);
    document.body.style.overflow = '';
  };
}
