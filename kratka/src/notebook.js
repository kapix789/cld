const NB_CELL=24,NB_PAD=58,NB_MAX_H=12000;
const NB={d:null,res:[],recs:[],mode:'type',tool:'pen',lastPen:'pen',penW:2.2,undo:[],redo:[],txt:null,saveT:0,liveT:0,draw:null,erase:null,
  sel:null,lasso:null,drag:null,task:null,
  touches:new Map(),pan:false,sawPen:false,dpr:1,W:0,H:0,where:'home',at:null,opener:null,
  show:true,shown:new Set(),read:true,hw:[],hwT:0,hwCache:new Map(),hwOpen:-1};
const NB_TOOLS={pen:{c:'--pen',w:2.2},ink:{c:'--ink',w:2.2},red:{c:'--red',w:2.2},grn:{c:'--green',w:2.2},hl:{c:'--nb-hl',w:16}};
const NB_KEY='kratka-zeszyt';
const nbId=()=>Math.random().toString(36).slice(2,9);
const nbPage=()=>NB.d.pages[NB.d.page];
const nbTa=$('#nbText'),nbCv=$('#nbInk'),nbSc=$('#nbScroll');
const nbNarrow=()=>window.matchMedia('(max-width:979px)').matches;

const nbJson=k=>{try{return JSON.parse(store.get(k,'null'))}catch(e){return null}};
function nbLoad(){
  let d=nbJson(NB_KEY);
  if(!d||!Array.isArray(d.pages)){
    const old=['algebra','fizyka','so'].flatMap(id=>{const o=nbJson('kratka-zeszyt-'+id);return o&&Array.isArray(o.pages)?o.pages:[]})
      .filter(p=>p&&((p.strokes||[]).length||String(p.text||'').trim()&&!CALC_OLD_EXAMPLES.includes(p.text)));
    d={pages:old.length?old:[{text:calcExample(),strokes:[]}],page:0,deg:true};
  }
  d.pages=d.pages.filter(p=>p&&typeof p==='object').map(p=>({text:String(p.text||''),
    strokes:(Array.isArray(p.strokes)?p.strokes:[]).filter(s=>s&&NB_TOOLS[s.c]&&Array.isArray(s.p)&&s.p.length>=2&&s.p.every(Number.isFinite)).map(s=>(s.id||(s.id=nbId()),s)),
    hw:p.hw&&typeof p.hw==='object'?p.hw:{},name:p.name?String(p.name):'',task:p.task||'',given:p.given?1:0}));
  if(!d.pages.length)d.pages=[{text:'',strokes:[],hw:{}}];
  d.page=Math.min(Math.max(0,d.page|0),d.pages.length-1);d.deg=d.deg!==false;
  return d;
}
function nbSave(){
  clearTimeout(NB.saveT);NB.saveT=0;if(!NB.d)return;
  let ok=true;try{localStorage.setItem(NB_KEY,JSON.stringify(NB.d))}catch(e){ok=false}
  $('#nbWarn').hidden=ok;
  if(ok)['algebra','fizyka','so'].forEach(id=>{try{localStorage.removeItem('kratka-zeszyt-'+id)}catch(e){}});
}
const nbSaveSoon=()=>{clearTimeout(NB.saveT);NB.saveT=setTimeout(nbSave,500)};
window.addEventListener('pagehide',()=>{nbTxtCommit();nbSave()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')nbSave()});

function nbOpen(){
  if(NB.d){nbLayout();return}
  NB.d=nbLoad();NB.undo=[];NB.redo=[];
  nbShowPage(true);
}
function nbShowPage(top){
  nbTa.value=nbPage().text;
  NB.hwCache.clear();nbHwMenuClose();nbPgMenuClose();nbSelClear(false);
  nbHead();nbCalc();NB.H=0;nbLayout();nbDraw();nbHwRun();
  if(top){nbSc.scrollTop=0;nbSc.scrollLeft=0}
}
function nbHead(){
  const k=NB.d.page,n=NB.d.pages.length;
  const nm=NB.d.pages[k].name;
  $('#nbPageN').innerHTML=`<span>${$t(`strona <b>${k+1}</b> z ${n}`,`page <b>${k+1}</b> of ${n}`)}</span>`+(nm?`<span class="nb-pname">${escH(nm)}</span>`:'');
  $('#nbPageN').title=$t('Kliknij, żeby zmienić stronę lub nazwę','Click to switch or name the page');
  $('#nbPrev').disabled=k===0;$('#nbNext').disabled=k===n-1;$('#nbDel').hidden=n===1;
  $$('#nbDeg [data-deg]').forEach(b=>{const on=(b.dataset.deg==='1')===NB.d.deg;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  nbBtns();
}
function nbBtns(){
  const pg=NB.d.page;
  $('#nbUndo').disabled=!(NB.txt&&NB.txt.page===pg)&&!NB.undo.some(x=>x.page===pg);
  $('#nbRedo').disabled=!NB.redo.some(x=>x.page===pg);
}
function nbGo(k){nbTxtCommit();NB.d.page=k;nbShowPage(true);nbSaveSoon()}
$('#nbPrev').onclick=()=>{if(NB.d.page>0)nbGo(NB.d.page-1)};
$('#nbNext').onclick=()=>{if(NB.d.page<NB.d.pages.length-1)nbGo(NB.d.page+1)};
$('#nbAdd').onclick=()=>{
  nbTxtCommit();const k=NB.d.page;
  NB.d.pages.splice(k+1,0,{text:'',strokes:[],hw:{}});
  [...NB.undo,...NB.redo].forEach(x=>{if(x.page>k)x.page++});
  nbGo(k+1);nbSave();
  if(NB.mode==='type')nbTa.focus({preventScroll:true});
};
function nbAsk(msg,yes,fn){
  const m=$('#nbMsg');
  show(m,'bad',`${msg}<div class="actions"><button type="button" class="btn small danger" data-ask="1">${yes}</button><button type="button" class="btn ghost small" data-ask="0">${$t('Anuluj','Cancel')}</button></div>`);
  m.onclick=e=>{const b=e.target.closest('[data-ask]');if(!b)return;m.className='msg';m.onclick=null;if(b.dataset.ask==='1')fn()};
  m.querySelector('[data-ask="0"]').focus({preventScroll:true});
}
$('#nbClear').onclick=()=>{
  const P=nbPage();if(!P.text&&!P.strokes.length)return;
  nbAsk($t('Wyczyścić tę stronę? Tekst i rysunki znikną, ale przycisk Cofnij je przywróci.','Clear this page? The text and the drawings go away, but Undo brings them back.'),$t('Wyczyść','Clear'),()=>{
    nbTxtCommit();const P=nbPage();nbHist({page:NB.d.page,op:'clear',strokes:P.strokes.slice(),text:P.text,hw:{...(P.hw||{})}});
    P.strokes=[];P.text='';P.hw={};nbShowPage(false);nbSave();
  });
};
$('#nbDel').onclick=()=>nbAsk($t('Usunąć tę stronę razem z rysunkami? Tego nie da się cofnąć.','Delete this page with its drawings? This cannot be undone.'),$t('Usuń stronę','Delete the page'),()=>{
  nbTxtCommit();const k=NB.d.page;NB.d.pages.splice(k,1);
  const fix=a=>a.filter(x=>x.page!==k).map(x=>{if(x.page>k)x.page--;return x});
  NB.undo=fix(NB.undo);NB.redo=fix(NB.redo);
  NB.d.page=Math.min(k,NB.d.pages.length-1);nbShowPage(true);nbSave();
});

const nbLineKey=(i,l)=>i+':'+l;
function nbShowRes(r,key){
  if(!r)return '';
  if(NB.show||NB.shown.has(key)||r.kind==='err'||r.kind==='note')return `<span class="nb-r${r.cls?' '+r.cls:''}">${r.html}</span>`;
  if(r.kind==='check')return `<span class="nb-r ${r.cls}">${r.verdict}</span>`;
  return '<span class="nb-r hid">?</span>';
}
function nbCalc(){
  const t=nbPage().text,recs=calcLines(t,{deg:NB.d.deg}),lines=t.split('\n');NB.recs=recs;NB.res=recs;
  $('#nbMirror').innerHTML=lines.map((l,i)=>{
    const c=l.search(/(^|\s)(#|\/\/)/);
    const txt=c<0?escH(l):escH(l.slice(0,c))+`<span class="nb-c">${escH(l.slice(c))}</span>`;
    return txt+nbShowRes(recs[i],nbLineKey(i,l));
  }).join('\n')+'\n';
}
function nbTxtCommit(){
  const T=NB.txt;if(!T)return;clearTimeout(T.t);NB.txt=null;
  const P=NB.d&&NB.d.pages[T.page];if(P&&P.text!==T.a)nbHist({page:T.page,op:'text',a:T.a,b:P.text});
  if(NB.d)nbBtns();
}
nbTa.addEventListener('input',()=>{
  const P=nbPage(),pg=NB.d.page;
  if(!NB.txt){NB.txt={page:pg,a:P.text,t:0};NB.redo=NB.redo.filter(x=>x.page!==pg)}
  P.text=nbTa.value;clearTimeout(NB.txt.t);NB.txt.t=setTimeout(nbTxtCommit,1000);
  nbCalc();nbLayout();nbBtns();nbSaveSoon();
  const v=nbTa.value.slice(0,nbTa.selectionEnd),col=v.length-v.lastIndexOf('\n')-1;
  if(nbSc.scrollLeft&&NB_PAD+col*nbCw()+NB_CELL<nbSc.clientWidth)nbSc.scrollLeft=0;
  clearTimeout(NB.liveT);NB.liveT=setTimeout(nbAnnounce,700);
});
nbTa.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();$('#nbExplain').click()}
});
function nbCw(){
  if(!NB.cw){const m=document.createElement('span');m.textContent='0'.repeat(20);$('#nbMirror').appendChild(m);NB.cw=m.getBoundingClientRect().width/20||9.6;m.remove()}
  return NB.cw;
}
function nbAnnounce(){
  if(document.activeElement!==nbTa)return;
  const r=NB.res[nbTa.value.slice(0,nbTa.selectionStart).split('\n').length-1];
  $('#nbLive').textContent=r?plain(r.html):'';
}
nbTa.addEventListener('scroll',()=>{if(nbTa.scrollTop||nbTa.scrollLeft){nbTa.scrollTop=0;nbTa.scrollLeft=0}});
nbTa.addEventListener('beforeinput',e=>{if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){e.preventDefault();nbUndo(e.inputType==='historyRedo')}});
['pointerdown','mousedown'].forEach(ev=>$('#nbKeys').addEventListener(ev,e=>{if(e.target.closest('[data-k]'))e.preventDefault()}));
$('#nbKeys').addEventListener('click',e=>{
  const b=e.target.closest('[data-k]');if(!b)return;
  const k=b.dataset.k;
  if(document.activeElement!==nbTa)nbTa.focus({preventScroll:true});
  const start=nbTa.selectionStart;
  let done=false;try{done=document.execCommand('insertText',false,k)}catch(_){done=false}
  if(!done){nbTa.setRangeText(k,nbTa.selectionStart,nbTa.selectionEnd,'end');nbTa.dispatchEvent(new Event('input'))}
  if(k.includes('(, )')){const p=start+k.indexOf('(')+1;nbTa.setSelectionRange(p,p)}
  else if(/\(\)$|\[\]$/.test(k)){const p=nbTa.selectionEnd-1;nbTa.setSelectionRange(p,p)}
});

function nbBox(s){
  if(!s.bb){let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;for(let i=0;i<s.p.length;i+=2){x1=Math.min(x1,s.p[i]);x2=Math.max(x2,s.p[i]);y1=Math.min(y1,s.p[i+1]);y2=Math.max(y2,s.p[i+1])}
    Object.defineProperty(s,'bb',{value:[x1,y1,x2,y2],enumerable:false,writable:true,configurable:true})}
  return s.bb;
}
const nbVis=()=>!!$('#nb').getClientRects().length;
function nbLayout(){
  if(!NB.d||!nbSc.clientWidth)return;
  const P=nbPage(),lines=P.text.split('\n').length;
  let mx=0,my=0;for(const s of P.strokes){const b=nbBox(s);if(b[2]>mx)mx=b[2];if(b[3]>my)my=b[3]}
  const up=v=>Math.ceil(v/NB_CELL)*NB_CELL;
  const needW=Math.max($('#nbMirror').offsetWidth+NB_CELL*3,mx+NB_CELL*2);
  const W=needW>nbSc.clientWidth?up(needW):nbSc.clientWidth;
  const minH=nbSc.clientHeight+(NB.mode==='pen'?NB_CELL*6:0),needH=Math.max((lines+7)*NB_CELL,my+NB_CELL*8,NB.H||0);
  const H=Math.min(NB_MAX_H,needH>minH?up(needH):minH);
  if(W!==NB.W||H!==NB.H){
    NB.W=W;NB.H=H;
    $('#nbPage').style.width=W+'px';$('#nbPage').style.height=H+'px';nbTa.style.width=W+'px';nbTa.style.height=H+'px';
    let dpr=Math.min(2,window.devicePixelRatio||1);if(W*H*dpr*dpr>16e6)dpr=Math.max(1,Math.sqrt(16e6/(W*H)));NB.dpr=dpr;
    nbCv.width=Math.round(W*dpr);nbCv.height=Math.round(H*dpr);nbCv.style.width=W+'px';nbCv.style.height=H+'px';
    nbDraw();
  }
  if(nbTa.scrollTop||nbTa.scrollLeft){nbTa.scrollTop=0;nbTa.scrollLeft=0}
}
let nbRT=0;
window.addEventListener('resize',()=>{clearTimeout(nbRT);nbRT=setTimeout(()=>{if(NB.d&&nbVis()){NB.H=0;nbLayout()}nbVV()},120)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{NB.cw=0;if(NB.d)nbLayout()});
let nbHwST=0;nbSc.addEventListener('scroll',()=>{if(NB.hw.length){clearTimeout(nbHwST);nbHwST=setTimeout(nbHwPaint,120)}},{passive:true});
nbSc.addEventListener('scroll',()=>{
  if(NB.mode==='pen'&&NB.d&&NB.H<NB_MAX_H&&nbSc.scrollTop+nbSc.clientHeight>NB.H-NB_CELL*3){NB.H+=NB_CELL*12;nbLayout()}
},{passive:true});

const nbCss=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim()||'#2343b5';
function nbStroke(ctx,s,col){
  const p=s.p,w=s.w||NB_TOOLS[s.c].w;
  ctx.strokeStyle=ctx.fillStyle=col[s.c];ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';
  if(p.length<=2){ctx.beginPath();ctx.arc(p[0],p[1],w/2,0,7);ctx.fill();return}
  ctx.beginPath();ctx.moveTo(p[0],p[1]);
  for(let i=2;i<p.length-2;i+=2)ctx.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);
  ctx.lineTo(p[p.length-2],p[p.length-1]);ctx.stroke();
}
function nbDraw(){
  const ctx=nbCv.getContext('2d');if(!ctx||!NB.d)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,nbCv.width,nbCv.height);ctx.setTransform(NB.dpr,0,0,NB.dpr,0,0);
  const col={};for(const k in NB_TOOLS)col[k]=nbCss(NB_TOOLS[k].c);
  const st=nbPage().strokes;
  for(const s of st)if(s.c==='hl')nbStroke(ctx,s,col);
  if(NB.draw&&NB.draw.s.c==='hl')nbStroke(ctx,NB.draw.s,col);
  for(const s of st)if(s.c!=='hl')nbStroke(ctx,s,col);
  if(NB.draw&&NB.draw.s.c!=='hl')nbStroke(ctx,NB.draw.s,col);
  if(NB.lasso&&NB.lasso.p.length>=4){
    const p=NB.lasso.p;ctx.save();
    ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();
    ctx.fillStyle=nbCss('--nb-sel');ctx.fill();
    ctx.setLineDash([5,4]);ctx.strokeStyle=nbCss('--pen');ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
  }
  if(NB.sel&&NB.sel.box){
    const b=NB.sel.box,pad=6;ctx.save();
    ctx.fillStyle=nbCss('--nb-sel');ctx.globalAlpha=.45;ctx.fillRect(b[0]-pad,b[1]-pad,b[2]-b[0]+pad*2,b[3]-b[1]+pad*2);
    ctx.globalAlpha=1;ctx.setLineDash([5,4]);ctx.strokeStyle=nbCss('--pen');ctx.lineWidth=1.5;
    ctx.strokeRect(b[0]-pad,b[1]-pad,b[2]-b[0]+pad*2,b[3]-b[1]+pad*2);ctx.restore();
  }
}
if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(NB.d)nbDraw()});
function nbPt(e){const r=nbCv.getBoundingClientRect();return [Math.round((e.clientX-r.left)*10)/10,Math.round((e.clientY-r.top)*10)/10]}
function nbSimplify(p,eps){
  const n=p.length/2;if(n<3)return p;
  const keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]];
  while(st.length){
    const [a,b]=st.pop(),ax=p[2*a],ay=p[2*a+1],dx=p[2*b]-ax,dy=p[2*b+1]-ay,L=Math.hypot(dx,dy);let md=0,mi=-1;
    for(let i=a+1;i<b;i++){const x=p[2*i]-ax,y=p[2*i+1]-ay,d=L<1e-6?Math.hypot(x,y):Math.abs(dx*y-dy*x)/L;if(d>md){md=d;mi=i}}
    if(md>eps){keep[mi]=1;st.push([a,mi],[mi,b])}
  }
  const out=[];for(let i=0;i<n;i++)if(keep[i])out.push(p[2*i],p[2*i+1]);return out;
}
function nbHist(op){NB.undo.push(op);if(NB.undo.length>400)NB.undo.shift();NB.redo=NB.redo.filter(x=>x.page!==op.page);nbBtns()}
function nbSegDist(x,y,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;
  if(L<1e-6)return Math.hypot(x-ax,y-ay);
  let t=((x-ax)*dx+(y-ay)*dy)/L;t=t<0?0:t>1?1:t;
  return Math.hypot(x-(ax+t*dx),y-(ay+t*dy));
}
function nbInPoly(x,y,p){
  let inside=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const xi=p[i],yi=p[i+1],xj=p[j],yj=p[j+1];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;
  }
  return inside;
}
function nbSelBox(ids){
  if(!NB.d||!ids||!ids.size)return null;
  let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9,any=false;
  for(const s of nbPage().strokes){
    if(!ids.has(s.id))continue;
    const b=nbBox(s);x1=Math.min(x1,b[0]);y1=Math.min(y1,b[1]);x2=Math.max(x2,b[2]);y2=Math.max(y2,b[3]);any=true;
  }
  return any?[x1,y1,x2,y2]:null;
}
function nbSelBarPos(){
  const bar=$('#nbSelBar');if(!bar)return;
  if(!NB.sel||!NB.sel.box||NB.drag){bar.hidden=true;return}
  const b=NB.sel.box;
  bar.style.left=Math.max(4,Math.min(b[0],NB.W-230))+'px';
  bar.style.top=(b[1]>52?b[1]-48:b[3]+10)+'px';
  bar.hidden=false;
}
function nbSelClear(redraw=true){
  if(!NB.sel&&!NB.lasso&&!NB.drag)return;
  NB.sel=null;NB.lasso=null;NB.drag=null;
  const bar=$('#nbSelBar');if(bar)bar.hidden=true;
  if(redraw&&NB.d)nbDraw();
}
function nbSelDup(){
  if(!NB.d||!NB.sel)return;
  const P=nbPage(),src=P.strokes.filter(s=>NB.sel.ids.has(s.id));if(!src.length)return;
  const dy=Math.ceil((NB.sel.box[3]-NB.sel.box[1]+NB_CELL)/NB_CELL)*NB_CELL;
  const clones=src.map(s=>({c:s.c,w:s.w,id:nbId(),p:s.p.map((v,i)=>i%2?Math.round((v+dy)*10)/10:v)}));
  P.strokes.push(...clones);
  nbHist({page:NB.d.page,op:'addMany',items:clones});
  const ids=new Set(clones.map(s=>s.id));NB.sel={ids,box:nbSelBox(ids)};
  if(NB.sel.box[3]>NB.H-NB_CELL*6)NB.H+=NB_CELL*12;
  nbLayout();nbDraw();nbSelBarPos();nbSaveSoon();nbHwSoon();
}
function nbSelDel(){
  if(!NB.d||!NB.sel)return;
  const st=nbPage().strokes,del=[];
  for(let i=st.length-1;i>=0;i--)if(NB.sel.ids.has(st[i].id)){del.push({i,s:st[i]});st.splice(i,1)}
  if(!del.length)return;
  nbHist({page:NB.d.page,op:'del',items:del});
  nbSelClear(false);nbDraw();nbSaveSoon();nbHwSoon();
}
$('#nbSelBar').addEventListener('pointerdown',e=>e.stopPropagation());
$('#nbSelDup').onclick=nbSelDup;
$('#nbSelDel').onclick=nbSelDel;
$('#nbSelCls').onclick=()=>nbSelClear();
function nbEraseAt(x,y){
  const st=nbPage().strokes,R=12;let hit=false;
  for(let i=st.length-1;i>=0;i--){
    const s=st[i],b=nbBox(s),w=(s.w||NB_TOOLS[s.c].w)/2+R;
    if(x<b[0]-w||x>b[2]+w||y<b[1]-w||y>b[3]+w)continue;
    let touch=s.p.length<=2&&Math.hypot(s.p[0]-x,s.p[1]-y)<=w;
    for(let k=0;!touch&&k<s.p.length-2;k+=2)if(nbSegDist(x,y,s.p[k],s.p[k+1],s.p[k+2],s.p[k+3])<=w)touch=true;
    if(touch){NB.erase.del.push({i,s});st.splice(i,1);hit=true}
  }
  if(hit)nbDraw();
}
function nbEraseEnd(){
  const E=NB.erase;NB.erase=null;if(!E||!E.del.length)return;
  nbHist({page:NB.d.page,op:'del',items:E.del});nbSaveSoon();nbHwSoon();
}
nbCv.addEventListener('pointerdown',e=>{
  if(NB.mode!=='pen'||!NB.d)return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(e.pointerType==='pen')NB.sawPen=true;
  if(e.pointerType==='touch'){
    NB.touches.set(e.pointerId,[e.clientX,e.clientY]);
    if(NB.sawPen||NB.touches.size>=2){
      if(NB.draw&&NB.draw.touch){NB.draw=null;nbDraw()}
      if(NB.lasso&&NB.lasso.touch){NB.lasso=null;nbDraw()}
      if(NB.erase&&NB.erase.touch)nbEraseEnd();
      NB.pan=true;e.preventDefault();return;
    }
  }
  e.preventDefault();
  nbHwMenuClose();nbPgMenuClose();
  try{nbCv.setPointerCapture(e.pointerId)}catch(_){}
  const [x,y]=nbPt(e);
  if(NB.tool==='erase'||e.pointerType==='pen'&&(e.button===5||(e.buttons&32))){nbSelClear(false);NB.erase={id:e.pointerId,touch:e.pointerType==='touch',del:[]};nbEraseAt(x,y);return}
  if(NB.tool==='sel'){
    if(NB.sel&&NB.sel.box){
      const b=NB.sel.box,pad=8;
      if(x>=b[0]-pad&&x<=b[2]+pad&&y>=b[1]-pad&&y<=b[3]+pad){
        NB.drag={id:e.pointerId,touch:e.pointerType==='touch',lx:x,ly:y,dx:0,dy:0};
        nbSelBarPos();nbDraw();return;
      }
    }
    nbSelClear(false);
    NB.lasso={id:e.pointerId,touch:e.pointerType==='touch',p:[x,y]};
    nbDraw();return;
  }
  const w=NB.tool==='hl'?NB_TOOLS.hl.w:NB.penW;
  NB.draw={id:e.pointerId,touch:e.pointerType==='touch',s:{c:NB.tool,w,p:[x,y],id:nbId()},sx:x,sy:y,x0:e.clientX,y0:e.clientY,t0:performance.now(),line:false};
  $('#nbHw').classList.add('dim');
  nbDraw();
});
nbCv.addEventListener('pointermove',e=>{
  if(NB.mode!=='pen'||!NB.d)return;
  if(e.pointerType==='touch'){
    const q=NB.touches.get(e.pointerId);
    if(q&&NB.pan){const n=NB.touches.size;nbSc.scrollLeft-=(e.clientX-q[0])/n;nbSc.scrollTop-=(e.clientY-q[1])/n;NB.touches.set(e.pointerId,[e.clientX,e.clientY]);e.preventDefault();return}
    if(q)NB.touches.set(e.pointerId,[e.clientX,e.clientY]);
  }
  let evs=e.getCoalescedEvents?e.getCoalescedEvents():[];if(!evs.length)evs=[e];
  if(NB.erase&&NB.erase.id===e.pointerId){for(const ev of evs){const [x,y]=nbPt(ev);nbEraseAt(x,y)}return}
  if(NB.drag&&NB.drag.id===e.pointerId){
    const [x,y]=nbPt(evs[evs.length-1]),sx=x-NB.drag.lx,sy=y-NB.drag.ly;
    if(Math.abs(sx)<.1&&Math.abs(sy)<.1)return;
    NB.drag.lx=x;NB.drag.ly=y;NB.drag.dx+=sx;NB.drag.dy+=sy;
    for(const s of nbPage().strokes){
      if(!NB.sel||!NB.sel.ids.has(s.id))continue;
      for(let i=0;i<s.p.length;i+=2){s.p[i]+=sx;s.p[i+1]+=sy}
      delete s.bb;
    }
    if(NB.sel&&NB.sel.box)NB.sel.box=[NB.sel.box[0]+sx,NB.sel.box[1]+sy,NB.sel.box[2]+sx,NB.sel.box[3]+sy];
    nbDraw();return;
  }
  if(NB.lasso&&NB.lasso.id===e.pointerId){
    const p=NB.lasso.p;let moved=false;
    for(const ev of evs){const [x,y]=nbPt(ev);if(Math.hypot(x-p[p.length-2],y-p[p.length-1])>=4){p.push(x,y);moved=true}}
    if(moved)nbDraw();
    return;
  }
  const D=NB.draw;if(!D||D.id!==e.pointerId)return;
  if(e.shiftKey){
    const [x,y]=nbPt(evs[evs.length-1]);
    D.line=true;D.s.p=[D.sx,D.sy,x,y];
    if(!D.raf)D.raf=requestAnimationFrame(()=>{D.raf=0;if(NB.draw===D)nbDraw()});
    return;
  }
  const p=D.s.p,ctx=nbCv.getContext('2d'),t=NB_TOOLS[D.s.c];let moved=false;
  ctx.setTransform(NB.dpr,0,0,NB.dpr,0,0);ctx.strokeStyle=nbCss(t.c);ctx.lineWidth=D.s.w||t.w;ctx.lineCap='round';ctx.lineJoin='round';
  for(const ev of evs){
    const [x,y]=nbPt(ev),lx=p[p.length-2],ly=p[p.length-1];if(Math.hypot(x-lx,y-ly)<0.8)continue;
    p.push(x,y);moved=true;
    if(D.s.c!=='hl'){ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(x,y);ctx.stroke()}
  }
  if(moved&&D.s.c==='hl'&&!D.raf)D.raf=requestAnimationFrame(()=>{D.raf=0;if(NB.draw===D)nbDraw()});
});
function nbUp(e){
  if(e.pointerType==='touch'){NB.touches.delete(e.pointerId);if(!NB.touches.size)NB.pan=false}
  if(NB.erase&&NB.erase.id===e.pointerId){nbEraseEnd();return}
  if(NB.drag&&NB.drag.id===e.pointerId){
    const D=NB.drag;NB.drag=null;
    if(Math.hypot(D.dx,D.dy)>=.5&&NB.sel){
      const items=nbPage().strokes.filter(s=>NB.sel.ids.has(s.id));
      items.forEach(s=>{for(let i=0;i<s.p.length;i++)s.p[i]=Math.round(s.p[i]*10)/10;delete s.bb});
      NB.sel.box=nbSelBox(NB.sel.ids);
      nbHist({page:NB.d.page,op:'move',items,dx:D.dx,dy:D.dy});
      if(NB.sel.box&&NB.sel.box[3]>NB.H-NB_CELL*6)NB.H+=NB_CELL*12;
      nbLayout();nbSaveSoon();nbHwSoon();
    }
    nbDraw();nbSelBarPos();return;
  }
  if(NB.lasso&&NB.lasso.id===e.pointerId){
    const L=NB.lasso;NB.lasso=null;
    if(e.type!=='pointercancel'){
      const ids=new Set();
      if(L.p.length>=6){
        for(const s of nbPage().strokes){
          const b=nbBox(s),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;
          let inside=nbInPoly(cx,cy,L.p);
          if(!inside){let hit=0,tot=s.p.length/2;for(let i=0;i<s.p.length;i+=2)if(nbInPoly(s.p[i],s.p[i+1],L.p))hit++;inside=hit*2>=tot}
          if(inside)ids.add(s.id);
        }
      }else{
        const [x,y]=nbPt(e),st=nbPage().strokes,R=10;
        for(let i=st.length-1;i>=0;i--){
          const s=st[i],b=nbBox(s),w=(s.w||NB_TOOLS[s.c].w)/2+R;
          if(x<b[0]-w||x>b[2]+w||y<b[1]-w||y>b[3]+w)continue;
          let touch=s.p.length<=2&&Math.hypot(s.p[0]-x,s.p[1]-y)<=w;
          for(let k=0;!touch&&k<s.p.length-2;k+=2)if(nbSegDist(x,y,s.p[k],s.p[k+1],s.p[k+2],s.p[k+3])<=w)touch=true;
          if(touch){ids.add(s.id);break}
        }
      }
      const box=nbSelBox(ids);NB.sel=box?{ids,box}:null;
    }
    nbDraw();nbSelBarPos();return;
  }
  const D=NB.draw;if(!D||D.id!==e.pointerId)return;
  NB.draw=null;const s=D.s;$('#nbHw').classList.remove('dim');
  if(e.type==='pointercancel'&&s.p.length<8&&!D.line){nbDraw();return}
  if(e.type==='pointerup'&&Math.hypot(e.clientX-D.x0,e.clientY-D.y0)<6&&performance.now()-D.t0<400){
    const k=[...$$('#nbHw .nb-hwc')].findIndex(c=>{const r=c.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
    if(k>=0){nbDraw();nbHwMenuOpen(k);return}
  }
  s.p=nbSimplify(s.p,0.35);
  nbPage().strokes.push(s);nbHist({page:NB.d.page,op:'add',s});
  if(nbBox(s)[3]>NB.H-NB_CELL*6)NB.H+=NB_CELL*12;
  nbLayout();nbDraw();nbSaveSoon();nbHwSoon();
}
nbCv.addEventListener('pointerup',nbUp);nbCv.addEventListener('pointercancel',nbUp);
nbCv.addEventListener('lostpointercapture',e=>{if((NB.draw&&NB.draw.id===e.pointerId)||(NB.drag&&NB.drag.id===e.pointerId)||(NB.lasso&&NB.lasso.id===e.pointerId))nbUp(e)});

function nbApply(op,back){
  const P=NB.d.pages[op.page];if(!P)return;const st=P.strokes;
  if(op.op==='add'){if(back){const k=st.lastIndexOf(op.s);if(k>=0)st.splice(k,1)}else st.push(op.s)}
  else if(op.op==='addMany'){if(back)op.items.forEach(s=>{const k=st.lastIndexOf(s);if(k>=0)st.splice(k,1)});else op.items.forEach(s=>st.push(s))}
  else if(op.op==='move'){const k=back?-1:1;op.items.forEach(s=>{for(let i=0;i<s.p.length;i+=2){s.p[i]=Math.round((s.p[i]+k*op.dx)*10)/10;s.p[i+1]=Math.round((s.p[i+1]+k*op.dy)*10)/10}delete s.bb})}
  else if(op.op==='del'){if(back)op.items.slice().reverse().forEach(x=>st.splice(Math.min(x.i,st.length),0,x.s));else op.items.forEach(x=>{const k=st.indexOf(x.s);if(k>=0)st.splice(k,1)})}
  else if(op.op==='text')P.text=back?op.a:op.b;
  else if(op.op==='clear'){if(back){P.strokes=op.strokes.slice();P.text=op.text;P.hw={...(op.hw||{})}}else{P.strokes=[];P.text='';P.hw={}}}
}
const nbChangeEnd=(a,b)=>{let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;let j=0;while(j<a.length-i&&j<b.length-i&&a[a.length-1-j]===b[b.length-1-j])j++;return b.length-j};
function nbUndo(redo){
  if(!NB.d)return;nbTxtCommit();nbSelClear(false);
  const pg=NB.d.page,from=redo?NB.redo:NB.undo,to=redo?NB.undo:NB.redo;
  let k=from.length-1;while(k>=0&&from[k].page!==pg)k--;
  if(k<0)return;
  const op=from.splice(k,1)[0];nbApply(op,!redo);to.push(op);
  const P=nbPage();
  if(nbTa.value!==P.text){const c=nbChangeEnd(nbTa.value,P.text);nbTa.value=P.text;if(document.activeElement===nbTa)nbTa.setSelectionRange(c,c)}
  NB.H=0;nbCalc();nbLayout();nbDraw();nbBtns();nbSaveSoon();nbHwSoon();
}
$('#nbUndo').onclick=()=>nbUndo(false);$('#nbRedo').onclick=()=>nbUndo(true);
document.addEventListener('keydown',e=>{
  if(!NB.d||e.defaultPrevented||!nbVis())return;
  const k=(e.key||'').toLowerCase(),t=e.target,inField=t&&t.closest&&t.closest('input,textarea,select,[contenteditable]');
  if((e.ctrlKey||e.metaKey)&&!e.altKey){
    if(k==='z'||k==='y'){
      if(t!==nbTa&&inField)return;
      e.preventDefault();nbUndo(k==='y'||e.shiftKey);return;
    }
    if(k==='d'&&NB.mode==='pen'&&NB.sel&&!inField){e.preventDefault();nbSelDup();return}
  }
  if(NB.mode!=='pen'||e.ctrlKey||e.metaKey||e.altKey||inField)return;
  if(!$('#pl').hidden||!$('#bs').hidden||!$('#nbHwMenu').hidden||!$('#nbPgMenu').hidden)return;
  const map={'1':'pen','2':'ink','3':'red','4':'grn',h:'hl',e:'erase',l:'sel'};
  if(map[k]){e.preventDefault();nbTool(map[k]);return}
  if(k==='p'){e.preventDefault();nbTool(NB.lastPen||'pen');return}
  if(k==='['||k===']'){
    e.preventDefault();const ws=[1.6,2.2,3.6];
    let i=ws.findIndex(w=>Math.abs(w-NB.penW)<.05);if(i<0)i=1;
    nbSetW(ws[Math.max(0,Math.min(ws.length-1,i+(k===']'?1:-1)))],true);return;
  }
  if((k==='delete'||k==='backspace')&&NB.sel){e.preventDefault();nbSelDel();return}
  if(k==='escape'&&NB.sel){e.preventDefault();nbSelClear();return}
});

function nbMode(m,user){
  m=m==='pen'?'pen':'type';NB.mode=m;
  $('#nb').classList.toggle('nb-pen',m==='pen');
  $$('#nbMode [data-nbm]').forEach(b=>{const on=b.dataset.nbm===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  nbTa.tabIndex=m==='pen'?-1:0;
  nbHwMenuClose();nbPgMenuClose();nbSelClear(false);
  if(m==='pen'){nbTxtCommit();if(document.activeElement===nbTa)nbTa.blur()}
  if(NB.d){nbLayout();nbDraw()}
  if(user){store.set('kratka-zeszyt-tryb',m);if(m==='type')nbTa.focus({preventScroll:true})}
  if(user&&m==='pen'&&window.matchMedia('(pointer:coarse)').matches&&store.get('kratka-zeszyt-palce')!=='1'){
    store.set('kratka-zeszyt-palce','1');
    show($('#nbMsg'),'info',$t('Jednym palcem piszesz, a dwoma przewijasz kartkę. Zeszyt czyta cyfry i znaki działań; odczyt i wynik pojawią się obok.','Write with one finger and scroll the page with two. The notebook reads digits and operation signs; the reading and the result appear next to them.'));
  }
}
$('#nbMode').addEventListener('click',e=>{const b=e.target.closest('[data-nbm]');if(b)nbMode(b.dataset.nbm,true)});
function nbTool(t){
  const bs=$$('#nbTools [data-tool]');if(!bs.some(x=>x.dataset.tool===t))return;
  NB.tool=t;if(t!=='erase'&&t!=='sel')NB.lastPen=t;
  $('#nb').dataset.tool=t;
  bs.forEach(x=>{const on=x.dataset.tool===t;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
  if(t!=='sel')nbSelClear();
}
$('#nbTools').addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(b)nbTool(b.dataset.tool)});
function nbSetW(w,user){
  NB.penW=w;
  $$('#nbWidth [data-w]').forEach(x=>{const on=Math.abs(+x.dataset.w-w)<.05;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
  if(user)store.set('kratka-zeszyt-grubosc',String(w));
}
$('#nbWidth').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(b)nbSetW(+b.dataset.w,true)});
$('#nbDeg').addEventListener('click',e=>{const b=e.target.closest('[data-deg]');if(!b||!NB.d)return;NB.d.deg=b.dataset.deg==='1';nbHead();nbCalc();nbLayout();nbSaveSoon()});

function nbGiven(html){
  const d=document.createElement('div');d.innerHTML=html.replace(/<\/(li|div|p|td)>/g,' $&');
  const pre=[],seenM=new Set(),num=s=>s.replace(/−/g,'-').replace(/\s+/g,''),cols=e=>+(((e.getAttribute('style')||'').match(/repeat\((\d+)/)||[])[1]||0);
  d.querySelectorAll('.fr').forEach(f=>{const [a,b]=[...f.children].map(x=>x.textContent.trim());f.replaceWith(document.createTextNode(`${a}/${b}`))});
  d.querySelectorAll('.gv').forEach(g=>{
    const m=g.querySelector('.mat');
    if(m){
      const lab=(g.textContent.split('=')[0]||'').trim(),n=cols(m),c=[...m.children].map(x=>num(x.textContent));
      if(!/^[A-Za-z]\w*$/.test(lab)||!n||!c.length||c.some(x=>!x))return;
      const rows=[];for(let i=0;i<c.length;i+=n)rows.push(c.slice(i,i+n).join(' '));
      if(!seenM.has(lab)){seenM.add(lab);pre.push(`${lab} = [${rows.join('; ')}]`)}
      g.remove();return;
    }
    const raw=g.textContent.replace(/−/g,'-').replace(/\s+/g,' ').trim();
    const vm=raw.match(/^([A-Za-z]\d*)\s*=\s*\(([^()]+)\)$/);
    if(vm){
      const cs=vm[2].split(',').map(x=>x.trim()).filter(Boolean);
      if(cs.length>=2&&cs.every(x=>/^-?\d+(?:\/\d+)?$/.test(x))&&!seenM.has(vm[1])){
        seenM.add(vm[1]);pre.push(`${vm[1]} = [${cs.join(' ')}]`);g.remove();return;
      }
    }
    const bm=raw.match(/^([A-Za-z])(′|')?\s*=\s*\((\(.*\))\)$/);
    if(bm){
      const vecs=[...bm[3].matchAll(/\(([^()]+)\)/g)].map(x=>x[1].split(',').map(s=>s.trim()).filter(Boolean)).filter(cs=>cs.length>=2&&cs.every(s=>/^-?\d+(?:\/\d+)?$/.test(s)));
      if(vecs.length>=2){
        const lab=bm[2]?bm[1]+'2':bm[1];
        if(!seenM.has(lab)){seenM.add(lab);pre.push(`${lab} = [${vecs[0].map((_,i)=>vecs.map(v=>v[i]).join(' ')).join('; ')}]`)}
        g.remove();
      }
    }
  });
  d.querySelectorAll('.sys').forEach(sy=>{
    const n=cols(sy),c=[...sy.children].map(x=>x.textContent.trim());if(!n)return;
    const rows=[],names=[];
    for(let i=0;i<c.length;i+=n){
      const [l,r]=num(c.slice(i,i+n).join(' ')).split('=');if(r===undefined)return;
      const co={},re=/([+-]?)(\d+(?:[.,]\d+)?(?:\/\d+)?)?([a-z]\d*)/g;let m;
      while((m=re.exec(l))){co[m[3]]=(m[1]==='-'?'-':'')+(m[2]||'1');if(!names.includes(m[3]))names.push(m[3])}
      rows.push({co,r});
    }
    if(!rows.length||!names.length)return;
    const ord=['x','y','z','t'];names.sort((a,b)=>{const ia=ord.indexOf(a),ib=ord.indexOf(b);return ia>=0&&ib>=0?ia-ib:a.localeCompare(b,undefined,{numeric:true})});
    const A=seenM.has('A')?'M':'A';
    pre.push(`# ${$t('kolumny','columns')}: ${names.join(', ')}`,`${A} = [${rows.map(r=>names.map(x=>r.co[x]||'0').join(' ')).join('; ')}]`,`b = [${rows.map(r=>r.r).join('; ')}]`);
    (sy.closest('.sysbox')||sy).remove();
  });
  d.querySelectorAll('sup').forEach(x=>{x.textContent='^'+x.textContent});
  const t=d.textContent.replace(/−/g,'-').replace(/\s+/g,' '),out=[],seen=new Set();
  const re=/(^|[\s(,;:])([A-Za-zα-ωΔ][A-Za-z0-9]{0,3})\s*=\s*(-?\d+(?:[.,]\d+)?(?:·10\^-?\d+)?)(?:\s*([^\s,;.)]+))?/g;
  let m;
  while((m=re.exec(t))&&out.length<12){
    if(seen.has(m[2]))continue;seen.add(m[2]);
    const u=m[4]&&cUnit(m[4])?' '+m[4]:'';
    out.push(`${m[2]} = ${m[3]}${u}`);
  }
  return [...pre,...out];
}
function nbHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
function nbTaskSync(){
  const can=!!(NB.task&&NB.full);
  $('#nbTaskBtn').hidden=!can;
  if(!can){$('#nbTaskPop').hidden=true;$('#nbTaskBtn').setAttribute('aria-expanded','false');$('#nbTaskBtn').classList.remove('on')}
}
$('#nbTaskBtn').onclick=()=>{
  const p=$('#nbTaskPop'),open=p.hidden;
  p.hidden=!open;$('#nbTaskBtn').setAttribute('aria-expanded',open);$('#nbTaskBtn').classList.toggle('on',open);
  NB.H=0;requestAnimationFrame(()=>{nbLayout();nbHwPaint()});
};
function nbDrawerOpen(task,opener){
  nbOpen();
  NB.opener=opener||null;NB.task=task||null;
  $('#nbdTask').hidden=!task;
  if(task){
    const h=`<div class="task-q">${task.q}</div>${task.body||''}`;
    $('#nbdTaskBody').innerHTML=h;$('#nbTaskPop').innerHTML=h;$('#nbdTask').open=true;
  }else $('#nbTaskPop').innerHTML='';
  nbTaskSync();
  $('#nbdHost').appendChild($('#nb'));NB.where='drawer';
  $('#nbd').hidden=false;document.documentElement.classList.add('nbd-open');
  $$('[data-pad]').forEach(b=>{b.classList.add('on');b.setAttribute('aria-pressed','true')});
  if(nbNarrow())document.body.style.overflow='hidden';
  if(task){
    const d=document.createElement('div');d.innerHTML=task.q;const q=d.textContent.replace(/\s+/g,' ').trim();
    const d2=document.createElement('div');d2.innerHTML=task.body||'';const bt=d2.textContent.replace(/\s+/g,' ').trim();
    const key=q.slice(0,160)+'#'+nbHash(q+'|'+bt);
    let k=NB.d.pages.findIndex(x=>x.task===key);
    if(k<0){
      const cur=nbPage(),empty=!cur.text.trim()&&!cur.strokes.length&&!cur.task;
      const add=nbGiven(task.q+' '+(task.body||''));
      const pg={text:add.length?`# ${$t('dane z zadania','given')}\n${add.join('\n')}\n`:'',strokes:[],hw:{},task:key,name:q.length>40?q.slice(0,38)+'…':q,given:1};
      nbTxtCommit();
      if(empty){NB.d.pages[NB.d.page]=pg;k=NB.d.page}else{NB.d.pages.push(pg);k=NB.d.pages.length-1}
    }
    const T=NB.d.pages[k];
    if(!T.given){T.given=1;const have=T.text.split('\n'),add=nbGiven(task.q+' '+(task.body||'')).filter(l=>!have.includes(l));
      if(add.length)T.text=`# ${$t('dane z zadania','given')}\n${add.join('\n')}\n`+(T.text.trim()?T.text:'')}
    NB.d.page=k;nbShowPage(false);nbSave();
  }
  const P=nbPage();if(P.text&&!P.text.endsWith('\n')){P.text+='\n';nbTa.value=P.text;nbCalc();nbSaveSoon()}
  nbVV();NB.H=0;nbLayout();
  const end=nbTa.value.length;nbTa.setSelectionRange(end,end);
  nbSc.scrollTop=Math.max(0,(nbTa.value.split('\n').length+3)*NB_CELL-nbSc.clientHeight);
  if(!nbNarrow()&&NB.mode==='type')nbTa.focus({preventScroll:true});else $('#nbdClose').focus({preventScroll:true});
}
function nbDrawerClose(){
  if($('#nbd').hidden)return;
  if(NB.full)nbFull(false);
  NB.task=null;nbTaskSync();
  nbTxtCommit();nbPgMenuClose();nbSave();
  $('#nbd').hidden=true;document.documentElement.classList.remove('nbd-open');document.body.style.overflow='';
  $('#nbHome').appendChild($('#nb'));NB.where='home';nbVV();
  $$('[data-pad]').forEach(b=>{b.classList.remove('on');b.setAttribute('aria-pressed','false')});
  if(NB.opener&&document.contains(NB.opener)&&NB.opener.offsetParent)NB.opener.focus({preventScroll:true});
  NB.opener=null;
}
$('#nbdClose').onclick=nbDrawerClose;
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented)return;
  if(!$('#nbPgMenu').hidden){nbPgMenuClose();e.preventDefault();return}
  if(!$('#nbTaskPop').hidden){$('#nbTaskBtn').click();e.preventDefault();return}
  if(NB.full&&$('#pl').hidden){nbFull(false);e.preventDefault();return}
  if(!$('#nbd').hidden&&$('#pl').hidden&&$('#bs').hidden){nbDrawerClose();e.preventDefault()}
});
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-pad]');if(!b)return;
  if(!$('#nbd').hidden){nbDrawerClose();return}
  const id=b.dataset.pad,q=document.getElementById(id+'Q'),body=document.getElementById(id+'Body');
  nbDrawerOpen(q?{q:q.innerHTML,body:body?body.innerHTML:''}:null,b);
});
function nbVV(){
  const d=$('#nbd'),v=window.visualViewport;
  if(d.hidden||!v||!nbNarrow()){d.style.top=d.style.height=d.style.bottom='';d.classList.remove('nbd-kb');return}
  d.style.top=v.offsetTop+'px';d.style.height=v.height+'px';d.style.bottom='auto';
  d.classList.toggle('nbd-kb',v.height<window.innerHeight*0.75);
}
if(window.visualViewport){visualViewport.addEventListener('resize',nbVV);visualViewport.addEventListener('scroll',nbVV)}

HOOKS.start.push(()=>{
  nbMode(store.get('kratka-zeszyt-tryb')==='pen'?'pen':'type',false);
  const w=+store.get('kratka-zeszyt-grubosc');if(w>=1&&w<=6)nbSetW(w,false);
});
HOOKS.view.push((S,view)=>{
  const at=view==='zeszyt'?'zeszyt':S.id+'-'+view;
  if(NB.at&&NB.at!==at){nbDrawerClose();if(NB.full)nbFull(false)}
  NB.at=at;
  $$('#nb [aria-label]').forEach(b=>{b.title=b.getAttribute('aria-label')});
  if(view==='zeszyt'){nbOpen();requestAnimationFrame(()=>{NB.H=0;nbLayout()})}
});
HOOKS.lang.push(()=>{if(NB.d){nbHead();nbCalc();nbLayout();nbHwRun()}});
HOOKS.theme.push(()=>{if(NB.d)nbDraw()});

function nbFull(on){
  NB.full=!!on;$('#nb').classList.toggle('nb-full',NB.full);document.documentElement.classList.toggle('nb-full-on',NB.full);
  $('#nbFull').setAttribute('aria-pressed',NB.full);$('#nbFull').classList.toggle('on',NB.full);
  nbTaskSync();
  const de=document.documentElement;
  if(NB.full){
    if(!document.fullscreenElement&&de.requestFullscreen)de.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
  }else{
    NB.fs=false;
    if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
  }
  if($('#nbd').hidden)document.body.style.overflow=NB.full?'hidden':'';
  NB.H=0;requestAnimationFrame(()=>{nbLayout();nbHwPaint()});
}
$('#nbFull').onclick=()=>nbFull(!NB.full);
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement){NB.fs=true;NB.fsT=performance.now();return}
  const had=NB.fs&&performance.now()-(NB.fsT||0)>300;
  NB.fs=false;
  if(had&&NB.full)nbFull(false);
});

function nbShowMode(on,user){
  NB.show=!!on;$('#nbShow').setAttribute('aria-pressed',NB.show);$('#nbShow').classList.toggle('on',!NB.show);
  $('#nbReveal').hidden=NB.show;
  if(user)store.set('kratka-zeszyt-wyniki',NB.show?'1':'0');
  if(NB.d){nbCalc();nbLayout();nbHwPaint()}
}
$('#nbShow').onclick=()=>nbShowMode(!NB.show,true);
function nbCaretLine(){
  const t=nbTa.value,i=t.slice(0,nbTa.selectionStart).split('\n').length-1,J=calcJoin(t);
  let k=i;while(k<J.length-1&&J[k]&&J[k].cont)k++;
  return k;
}
['pointerdown','mousedown'].forEach(ev=>['#nbExplain','#nbReveal'].forEach(id=>$(id).addEventListener(ev,e=>e.preventDefault())));
$('#nbReveal').onclick=()=>{
  if(!NB.d)return;nbTxtCommit();
  const k=nbCaretLine(),lines=nbPage().text.split('\n'),r=NB.recs[k];
  if(!r){show($('#nbMsg'),'info',$t('W tej linii nie ma wyniku do pokazania. Ustaw kursor w linii z działaniem.','There is no result on this line. Put the cursor on a line with a calculation.'));return}
  NB.shown.add(nbLineKey(k,lines[k]));nbCalc();nbLayout();
};
function nbExplain(rec,src,name){
  try{
    const fr=calcSteps(rec,src);
    if(!fr||!fr.length)throw new Error('');
    play(()=>calcSteps(rec,src),escH(name).slice(0,80),$('#nbMsg'));
  }catch(e){show($('#nbMsg'),'bad',$t('Tej linii nie da się rozpisać.','This line cannot be explained.'))}
}
const nbAugExpr=rec=>rec&&rec.kind==='note'&&rec.bar&&rec.src?(rec.rhs===1?`solve(${rec.src})`:`rref(${rec.src})`):null;
$('#nbExplain').onclick=()=>{
  if(!NB.d)return;nbTxtCommit();
  const t=nbTa.value,a=nbTa.selectionStart,b=nbTa.selectionEnd,k=nbCaretLine(),rec=NB.recs[k],line=t.split('\n')[k]||'';
  const sel=t.slice(a,b).trim();
  if(sel&&!sel.includes('\n')&&/[\d)]/.test(sel)){
    const L=t.slice(0,a).split('\n').length-1;
    const env=NB.recs.slice(0,L+1).reverse().find(r=>r&&r.env);
    try{calcSteps({env:env?env.env:new Map(),deg:NB.d.deg,dec:/\d[.,]\d/.test(sel)},sel)}catch(e){show($('#nbMsg'),'bad',$t('Zaznaczony fragment nie jest pełnym działaniem.','The selection is not a complete calculation.'));return}
    nbExplain({env:env?env.env:new Map(),deg:NB.d.deg,dec:/\d[.,]\d/.test(sel)},sel,sel);return;
  }
  const aug=nbAugExpr(rec);
  if(aug){nbExplain(rec,aug,aug);return}
  if(!rec||rec.kind==='err'||rec.kind==='note'){show($('#nbMsg'),'info',rec&&rec.kind==='err'?$t('W tej linii jest błąd: ','This line has an error: ')+rec.html:$t('Ustaw kursor w linii z działaniem (albo zaznacz działanie) i kliknij Rozpisz.','Put the cursor on a line with a calculation (or select one) and click Explain.'));return}
  nbExplain(rec,undefined,line.replace(/(^|\s)(#|\/\/).*$/,'').trim());
};

function nbReadMode(on,user){
  NB.read=!!on;$('#nbRead').setAttribute('aria-pressed',NB.read);$('#nbRead').classList.toggle('on',NB.read);
  if(user)store.set('kratka-zeszyt-pismo',NB.read?'1':'0');
  if(NB.d)nbHwRun();
}
$('#nbRead').onclick=()=>nbReadMode(!NB.read,true);
const nbHwSoon=()=>{clearTimeout(NB.hwT);NB.hwT=setTimeout(nbHwRun,700)};
const nbHwMath=text=>/[+\-−·*×/:^=|]/.test(text.replace(/^[−-]/,''))||/^\[.+\]$/.test(text.trim());
function nbHwRun(){
  clearTimeout(NB.hwT);NB.hw=[];
  if(!NB.d)return;
  const P=nbPage(),st=P.strokes.filter(s=>s.c!=='hl');
  if(NB.read&&st.length){
    const defs=(P.text.match(/^\s*[ABC]\s*(?:=|\[)/gm)||[]).map(x=>x.trim()[0]);
    let found=[];try{found=hwRead(st,NB.hwCache,defs)}catch(e){found=[]}
    const rows=found.map(f=>{const key=f.ks.map(k=>st[k].id).sort().join(','),fix=P.hw[key];return {...f,key,text:fix||f.text,show:fix||f.show,fixed:!!fix}}).sort((a,b)=>a.box[1]-b.box[1]);
    const ord=[...rows.filter(r=>/^[A-Za-z]\w*=/.test(r.text)),...rows.filter(r=>!/^[A-Za-z]\w*=/.test(r.text))];
    const base=P.text.split('\n').length+1,recs=calcLines(P.text+'\n# hw\n'+ord.map(r=>r.text).join('\n'),{deg:NB.d.deg});
    rows.forEach(r=>{const rec=recs[base+ord.indexOf(r)];if(rec&&nbHwMath(r.text))NB.hw.push({...r,rec})});
  }
  nbHwPaint();
}
function nbHwRes(r,open){
  if(r.kind==='err'||r.kind==='note')return r.html;
  if(r.kind==='check')return r.gaussStep?(open?r.html:r.verdict):(open&&!r.ok?`${r.verdict}, ${$t('wychodzi','it is')} ${calcShow(r.lv,r.dec,true).replace(/^[=≈] /,'')}`:r.verdict);
  return open?r.html:'?';
}
function nbHwPaint(){
  const L=$('#nbHw');if(!L)return;
  if(NB.hwOpen>=NB.hw.length)nbHwMenuClose();
  L.innerHTML=NB.hw.map((h,k)=>{
    const r=h.rec,res=nbHwRes(r,NB.show||NB.shown.has('hw:'+h.key));
    return `<button type="button" class="nb-hwc${h.fixed?' fixed':''}" data-hw="${k}" aria-label="${escH($t('Odczyt: ','Reading: ')+plain(h.show))}"><span class="nb-hwt">${escH(h.show)}</span><span class="nb-r ${r.cls||''}${res==='?'?' hid':''}">${res}</span></button>`;
  }).join('');
  const vis=nbSc.scrollLeft+nbSc.clientWidth-6;
  [...L.children].forEach((c,k)=>{
    const h=NB.hw[k],w=c.offsetWidth,right=h.box[2]+12;
    if(right+w<=vis){c.style.left=right+'px';c.style.top=Math.max(0,(h.box[1]+h.box[3])/2-c.offsetHeight/2)+'px'}
    else{c.style.left=Math.max(4,Math.min(h.box[0],vis-w))+'px';c.style.top=(h.box[3]+4)+'px'}
  });
}
function nbHwMenuClose(){NB.hwOpen=-1;const m=$('#nbHwMenu');if(m)m.hidden=true}
function nbHwMenuOpen(k){
  const h=NB.hw[k];if(!h)return;
  NB.hwOpen=k;const m=$('#nbHwMenu'),inp=$('#nbHwIn');
  inp.value=h.text;$('#nbHwSave').hidden=true;
  const r=h.rec,open=NB.show||NB.shown.has('hw:'+h.key),aug=nbAugExpr(r);
  $('#nbHwRes').innerHTML=open||r.kind!=='val'?`<span class="nb-r ${r.cls||''}">${open||r.kind==='err'||r.kind==='note'?r.html:r.verdict}</span>`:'';
  $('#nbHwShow').hidden=NB.show||NB.shown.has('hw:'+h.key)||r.kind==='err'||r.kind==='note';
  $('#nbHwExplain').hidden=r.kind==='err'||(r.kind==='note'&&!aug);
  m.style.left=Math.max(4,Math.min(h.box[0],NB.W-300))+'px';m.style.top=(h.box[3]+8)+'px';m.hidden=false;
  const bot=m.offsetTop+m.offsetHeight+8;if(bot>nbSc.scrollTop+nbSc.clientHeight)nbSc.scrollTop=bot-nbSc.clientHeight;
  inp.focus({preventScroll:true});
}
$('#nbHw').addEventListener('click',e=>{const b=e.target.closest('[data-hw]');if(b)nbHwMenuOpen(+b.dataset.hw)});
$('#nbHw').addEventListener('pointerdown',e=>e.stopPropagation());
$('#nbHwClose').onclick=nbHwMenuClose;
$('#nbHwIn').addEventListener('input',()=>{const h=NB.hw[NB.hwOpen];$('#nbHwSave').hidden=!h||$('#nbHwIn').value.trim()===h.text});
$('#nbHwIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!$('#nbHwSave').hidden)$('#nbHwSave').click();else nbHwMenuClose()}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();nbHwMenuClose()}});
$('#nbHwShow').onclick=()=>{const h=NB.hw[NB.hwOpen];if(!h)return;NB.shown.add('hw:'+h.key);const k=NB.hwOpen;nbHwPaint();nbHwMenuOpen(k)};
$('#nbHwExplain').onclick=()=>{const h=NB.hw[NB.hwOpen];if(!h)return;const aug=nbAugExpr(h.rec);nbExplain(h.rec,aug||undefined,aug||h.text)};
$('#nbHwCopy').onclick=()=>{
  const h=NB.hw[NB.hwOpen];if(!h||!NB.d)return;
  nbTxtCommit();
  const P=nbPage(),prev=P.text,add=($('#nbHwIn').value.trim()||h.text);
  P.text=(prev&&!prev.endsWith('\n')?prev+'\n':prev)+add+'\n';
  nbHist({page:NB.d.page,op:'text',a:prev,b:P.text});
  nbTa.value=P.text;nbHwMenuClose();nbCalc();nbLayout();nbSaveSoon();
  show($('#nbMsg'),'ok',$t(`Przepisano do tekstu: <code>${escH(add)}</code>`,`Copied to text: <code>${escH(add)}</code>`));
};
$('#nbHwSave').onclick=()=>{
  const h=NB.hw[NB.hwOpen];if(!h)return;
  const v=$('#nbHwIn').value.trim().replace(/\*/g,'·').replace(/(?<![eE])-/g,'−');if(!v)return;
  const P=nbPage();P.hw[h.key]=v;
  const cls=HW_MODEL.classes,norm=c=>c==='·'||c==='×'?'*':c==='−'?'-':c,chars=[...v.replace(/[\s^]/g,'')].map(norm),syms=h.syms||[];
  if(chars.length===syms.length)syms.forEach((s,i)=>{const c=chars[i],was=norm(s.ch);if(c!==was&&cls.includes(c)&&s.h)hwLearn(s.h,c)});
  NB.hwCache.clear();nbSave();nbHwMenuClose();nbHwRun();
};
HOOKS.start.push(()=>{nbShowMode(store.get('kratka-zeszyt-wyniki')!=='0',false);nbReadMode(store.get('kratka-zeszyt-pismo')!=='0',false)});

function nbPageImg(P){
  const C=NB_CELL,lines=P.text.split('\n'),res=calcText(P.text,{deg:NB.d.deg});
  let mx=0,my=0;P.strokes.forEach(s=>{const b=nbBox(s);mx=Math.max(mx,b[2]);my=Math.max(my,b[3])});
  const ctx0=document.createElement('canvas').getContext('2d');ctx0.font='16px "Fira Mono",monospace';
  const tw=Math.max(0,...lines.map(l=>ctx0.measureText(l).width+220));
  const W=Math.ceil(Math.max(720,NB_PAD+tw,mx+C)/C)*C,H=Math.ceil(Math.max(C*30,(lines.length+2)*C,my+C*2)/C)*C,k=2;
  const cv=document.createElement('canvas');cv.width=W*k;cv.height=H*k;const g=cv.getContext('2d');g.scale(k,k);
  g.fillStyle='#fff';g.fillRect(0,0,W,H);g.strokeStyle='#dce3ed';g.lineWidth=1;g.beginPath();
  for(let x=0;x<=W;x+=C){g.moveTo(x+.5,0);g.lineTo(x+.5,H)}for(let y=0;y<=H;y+=C){g.moveTo(0,y+.5);g.lineTo(W,y+.5)}g.stroke();
  g.fillStyle='#eba3a8';g.fillRect(48,0,1.5,H);
  if(P.name){g.font='600 13px "Fira Sans",sans-serif';g.fillStyle='#858fa4';g.fillText(P.name,NB_PAD,17)}
  lines.forEach((l,i)=>{const y=C+i*C+17;g.font='16px "Fira Mono",monospace';
    const ci=l.search(/(^|\s)(#|\/\/)/);
    if(ci<0){g.fillStyle='#152033';g.fillText(l,NB_PAD,y)}
    else{g.fillStyle='#152033';g.fillText(l.slice(0,ci),NB_PAD,y);g.fillStyle='#858fa4';g.fillText(l.slice(ci),NB_PAD+ctx0.measureText(l.slice(0,ci)).width,y)}
    const r=res[i];if(r){g.font='17px "STIX Two Text",Georgia,serif';g.fillStyle=r.cls==='err'||r.cls==='bad'?'#c02a34':r.cls==='ok'?'#1b7a3f':r.cls==='note'?'#858fa4':'#2343b5';
      g.fillText(plain(r.html.replace(/<sup>(.*?)<\/sup>/g,'^$1').replace(/<sub>(.*?)<\/sub>/g,'_$1')),NB_PAD+ctx0.measureText(l).width+18,y)}});
  const col={pen:'#2343b5',ink:'#152033',red:'#c02a34',grn:'#1b7a3f',hl:'rgba(255,212,0,.4)'};
  for(const pass of [1,0])P.strokes.filter(s=>(s.c==='hl')===!!pass).forEach(s=>nbStroke(g,s,col));
  const b=atob(cv.toDataURL('image/jpeg',.88).split(',')[1]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return {data:u,w:W*k,h:H*k};
}
function nbPdfBlob(imgs){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const add=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length};
  const obj=(n,f)=>{offs[n]=len;add(`${n} 0 obj\n`);f();add('\nendobj\n')};
  add('%PDF-1.4\n');
  const n=imgs.length,cnt=3+n*3;
  obj(1,()=>add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>add(`<< /Type /Pages /Kids [${imgs.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] /Count ${n} >>`));
  imgs.forEach((im,i)=>{
    const q=3+i*3,pw=595,ph=Math.round(595*im.h/im.w),c=`q ${pw} 0 0 ${ph} 0 0 cm /I${i} Do Q`;
    obj(q,()=>add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /I${i} ${q+1} 0 R >> >> /Contents ${q+2} 0 R >>`));
    obj(q+1,()=>{add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`);add(im.data);add('\nendstream')});
    obj(q+2,()=>add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`));
  });
  const x=len;
  add(`xref\n0 ${cnt}\n0000000000 65535 f \n`+offs.slice(1,cnt).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${cnt} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}
function nbPdfSave(all){
  nbTxtCommit();
  const pages=all?NB.d.pages:[nbPage()],blob=nbPdfBlob(pages.map(nbPageImg));
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=all?'zeszyt.pdf':`zeszyt-strona-${NB.d.page+1}.pdf`;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
$('#nbPdf').onclick=()=>{
  const m=$('#nbMsg');
  show(m,'info',$t('Pobierz jako PDF:','Download as PDF:')+`<div class="actions"><button type="button" class="btn small" data-pdf="0">${$t('Ta strona','This page')}</button><button type="button" class="btn ghost small" data-pdf="1">${$t('Wszystkie strony','All pages')} (${NB.d.pages.length})</button></div>`);
  m.onclick=e=>{const b=e.target.closest('[data-pdf]');if(!b)return;m.className='msg';m.onclick=null;nbPdfSave(b.dataset.pdf==='1')};
};

function nbPgMenuClose(){
  const m=$('#nbPgMenu');if(m)m.hidden=true;
  $('#nbPageN').setAttribute('aria-expanded','false');
}
function nbPgMenuRender(){
  const P=nbPage();
  $('#nbPgName').placeholder=$t('Nazwa bieżącej strony…','Name of the current page…');
  $('#nbPgName').value=P.name||'';
  $('#nbPgList').innerHTML=NB.d.pages.map((p,i)=>{
    const first=p.text.split('\n').map(l=>l.trim()).find(l=>l&&!/^(#|\/\/)/.test(l))||'';
    const lbl=p.name||first||(p.strokes.length?$t('pismo odręczne','handwriting'):$t('pusta strona','empty page'));
    return `<button type="button" class="nb-pgi${i===NB.d.page?' on':''}" data-pg="${i}"><b>${i+1}</b><span>${escH(lbl)}</span></button>`;
  }).join('');
}
$('#nbPageN').addEventListener('click',()=>{
  if(!NB.d)return;
  const m=$('#nbPgMenu'),open=m.hidden;
  if(!open){nbPgMenuClose();return}
  nbHwMenuClose();nbPgMenuRender();m.hidden=false;
  $('#nbPageN').setAttribute('aria-expanded','true');
  $('#nbPgName').focus({preventScroll:true});
});
$('#nbPgClose').onclick=nbPgMenuClose;
$('#nbPgSave').onclick=()=>{
  if(!NB.d)return;
  nbPage().name=$('#nbPgName').value.trim().slice(0,60);
  nbHead();nbPgMenuRender();nbSave();nbPgMenuClose();
};
$('#nbPgName').addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();$('#nbPgSave').click()}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();nbPgMenuClose()}
});
$('#nbPgDup').onclick=()=>{
  if(!NB.d)return;nbTxtCommit();
  const k=NB.d.page,P=nbPage();
  const cp={text:P.text,strokes:P.strokes.map(s=>({c:s.c,w:s.w,p:s.p.slice(),id:nbId()})),hw:{...(P.hw||{})},name:P.name?P.name+' (2)':'',task:'',given:0};
  NB.d.pages.splice(k+1,0,cp);
  [...NB.undo,...NB.redo].forEach(x=>{if(x.page>k)x.page++});
  nbGo(k+1);nbSave();
};
$('#nbPgList').addEventListener('click',e=>{
  const b=e.target.closest('[data-pg]');if(!b)return;
  nbGo(+b.dataset.pg);
});
