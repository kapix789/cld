class CalcErr extends Error{}
const C_FUN=new Set(['sqrt','√','sin','cos','tg','tan','ctg','cot','arcsin','asin','arccos','acos','arctg','arctan','atan','ln','log','lg','log2','exp','abs','det','inv','rank','rz','tr','rref','dot','norm','cross','proj','angle','solve']);
const C_FUN2=new Set(['dot','cross','proj','angle']);
const C_FUN12=new Set(['solve']);
const C_L='A-Za-zÀ-ÖØ-öø-ÿĀ-žΑ-Ωα-ω_';
const C_NUM=/^((?:\d+(?:[.,]\d+)?|\.\d+)(?:[eE][-+]?\d+)?)/;
const C_ID=new RegExp(`^[${C_L}][${C_L}0-9]*`);
const C_IDS=new RegExp(`[${C_L}][${C_L}0-9]*`,'g');
const C_ASG=new RegExp(`^([${C_L}][${C_L}0-9]*)\\s*=\\s*([^=]+)$`);
const C_LIT=/^[-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
const C_SUP={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-'};
const cNorm=s=>s.replace(/ᵀ/g,'^T').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g,m=>m.length>1?'^('+[...m].map(c=>C_SUP[c]).join('')+')':'^'+C_SUP[m]);
function calcTokens(s,has){
  const t=[];let i=0;
  while(i<s.length){
    const c=s[i],r=s.slice(i);
    if(/\s/.test(c)){i++;continue}
    if(c==='['){const j=s.indexOf(']',i);if(j<0)throw new CalcErr('[');t.push({k:'mat',v:s.slice(i+1,j)});i=j+1;continue}
    let m=r.match(/^0([bxo])([0-9a-f]+)(?:[.,]([0-9a-f]+))?/i);
    if(m){
      const base={b:2,x:16,o:8}[m[1].toLowerCase()],fr=m[3]||'';
      if(![...m[2]+fr].every(d=>parseInt(d,16)<base))throw new CalcErr('base');
      const v=fr?cBaseDec(m[2],fr,base):String(parseInt(m[2],base));
      t.push({k:'num',v,raw:m[0]});i+=m[0].length;continue;
    }
    m=r.match(/^(\d+)\/(\d+)(?![\d.,eE])/);
    if(m&&!(t.length&&t[t.length-1].k==='op'&&t[t.length-1].v==='^')){t.push({k:'frac',a:m[1],b:m[2]});i+=m[0].length;continue}
    m=r.match(C_NUM);
    if(m){t.push({k:'num',v:m[1].replace(',','.')});i+=m[1].length;continue}
    m=r.match(C_ID);
    if(m){
      const v=m[0],ch=[...v],one=c=>has(c)||c==='π'||c==='e';
      if(has&&!has(v)&&!C_FUN.has(v)&&v!=='pi'&&ch.length>1&&ch.length<=3&&ch.every(c=>/\p{L}/u.test(c))&&ch.some(one))ch.forEach(c=>t.push({k:'id',v:c}));
      else t.push({k:'id',v});
      i+=v.length;continue;
    }
    if('+-−–*·×÷/:^()!°%\'√|;'.includes(c)||c===','){t.push({k:'op',v:c==='−'||c==='–'?'-':c==='·'||c==='×'?'*':c===':'||c==='÷'?'/':c});i++;continue}
    throw new CalcErr(c);
  }
  return t;
}
function calcParse(tokens,has){
  let p=0;const peek=()=>tokens[p],is=v=>peek()&&peek().k==='op'&&peek().v===v;
  const expr=()=>{let a=term();while(is('+')||is('-')){const o=tokens[p++].v;a={t:'bin',o,a,b:term()}}return a};
  const startsFactor=()=>{const x=peek();return x&&(x.k==='num'||x.k==='frac'||x.k==='id'||x.k==='mat'||(x.k==='op'&&(x.v==='('||x.v==='√')))};
  const term=()=>{
    let a=unary();
    for(;;){
      if(is('*')||is('/')){const o=tokens[p++].v;a={t:'bin',o,a,b:unary()};continue}
      const prev=tokens[p-1],x=peek();
      if(prev&&startsFactor()&&!((x.k==='num'||x.k==='frac')&&(prev.k==='id'||prev.k==='num'||prev.k==='frac'))&&!(prev.k==='id'&&C_FUN.has(prev.v))){a={t:'bin',o:'*',a,b:unary()};continue}
      return a;
    }
  };
  const unary=()=>{if(is('-')){p++;return {t:'neg',a:unary()}}if(is('+')){p++;return unary()}return power()};
  const power=()=>{
    const a=post();
    if(is('^')){p++;
      if(peek()&&peek().k==='id'&&peek().v==='T'){p++;return postLoop({t:'post',o:'T',a})}
      return {t:'pow',a,b:unary()};
    }
    return a;
  };
  const postLoop=a=>{for(;;){if(is('!')||is('°')||is('%')){a={t:'post',o:tokens[p++].v,a}}else if(is("'")){p++;a={t:'post',o:'T',a}}else return a}};
  const post=()=>postLoop(primary());
  const cells=r=>(/,\s/.test(r)||(!/\s/.test(r)&&r.includes(',')&&!/^[+-−]?\d+,\d+$/.test(r.trim()))?r.split(','):r.split(/\s+/)).map(e=>e.trim()).filter(Boolean).map(e=>calcParse(calcTokens(e,has),has));
  const primary=()=>{
    const x=tokens[p++];if(!x)throw new CalcErr('end');
    if(x.k==='num')return x.raw?{t:'num',v:x.v,raw:x.raw}:{t:'num',v:x.v};
    if(x.k==='frac')return {t:'bin',o:'/',a:{t:'num',v:x.a},b:{t:'num',v:x.b},tight:true};
    if(x.k==='mat'){
      const rs=x.v.split(';').map(r=>r.trim()).filter(Boolean);
      let bar=null;
      const rows=rs.map(r=>{
        if(r.includes('|')){
          const ps=r.split('|');if(ps.length!==2)throw new CalcErr('ragged');
          const L=cells(ps[0].trim()),R=cells(ps[1].trim());
          if(!L.length||!R.length)throw new CalcErr('ragged');
          if(bar===null)bar=L.length;else if(bar!==L.length)throw new CalcErr('ragged');
          return [...L,...R];
        }
        if(bar!==null&&bar>0)throw new CalcErr('ragged');
        bar=0;return cells(r);
      });
      return bar?{t:'mat',rows,bar}:{t:'mat',rows};
    }
    if(x.k==='op'&&x.v==='('){const a=expr();if(!is(')'))throw new CalcErr(')');p++;return a}
    if(x.k==='op'&&x.v==='|'){const a=expr();if(!is('|'))throw new CalcErr('|');p++;return {t:'call',f:'abs',a}}
    if(x.k==='op'&&x.v==='√')return {t:'call',f:'sqrt',a:post()};
    if(x.k==='id'){
      if(C_FUN.has(x.v)){
        if(is('(')){
          p++;const args=[expr()];
          while(is(',')||is(';')){p++;args.push(expr())}
          if(!is(')'))throw new CalcErr(')');
          p++;
          if(C_FUN12.has(x.v)){if(args.length<1||args.length>2)throw new CalcErr('args');return args.length===2?{t:'call',f:x.v,a:args[0],b:args[1]}:{t:'call',f:x.v,a:args[0]}}
          if(C_FUN2.has(x.v)){if(args.length!==2)throw new CalcErr('args');return {t:'call',f:x.v,a:args[0],b:args[1]}}
          if(args.length!==1)throw new CalcErr('args');
          return {t:'call',f:x.v,a:args[0]};
        }
        if(C_FUN2.has(x.v))throw new CalcErr('args');
        return {t:'call',f:x.v,a:post()};
      }
      return {t:'var',n:x.v};
    }
    throw new CalcErr(x.v);
  };
  const a=expr();
  if(p<tokens.length)throw new CalcErr('rest');
  return a;
}

const isMat=v=>!!(v&&v.mat);
const isSys=v=>!!(v&&v.sys);
const isFr=v=>v instanceof Fr;
const toNum=v=>isFr(v)?v.n/v.d:v;
const SAFE=9e15;
const frOk=(n,d)=>Math.abs(n)<SAFE&&Math.abs(d)<SAFE;
function cAdd(a,b,s=1){
  if(isFr(a)&&isFr(b)&&frOk(a.n*b.d,b.n*a.d)&&frOk(a.d*b.d,1))return s>0?a.add(b):a.sub(b);
  return toNum(a)+s*toNum(b);
}
function cMul(a,b){if(isFr(a)&&isFr(b)&&frOk(a.n*b.n,a.d*b.d))return a.mul(b);return toNum(a)*toNum(b)}
function cDiv(a,b){
  if(isFr(b)?b.z:b===0)throw new CalcErr('div0');
  if(isFr(a)&&isFr(b)&&frOk(a.n*b.d,a.d*b.n))return a.div(b);
  return toNum(a)/toNum(b);
}
const cNeg=a=>isFr(a)?a.neg():-a;
const cZero=a=>isFr(a)?a.z:Math.abs(a)<1e-12;
function cPowS(a,b){
  if(isFr(b)&&b.d===1&&Math.abs(b.n)<=200&&isFr(a)){
    let r=F(1);const n=Math.abs(b.n);
    for(let k=0;k<n;k++){const q=cMul(r,a);if(!isFr(q))return Math.pow(toNum(a),toNum(b));r=q}
    return b.n<0?cDiv(F(1),r):r;
  }
  const r=Math.pow(toNum(a),toNum(b));
  if(Number.isNaN(r))throw new CalcErr('nan');
  return r;
}
function mDims(A,B,what){if(A.length!==B.length||A[0].length!==B[0].length)throw new CalcErr('dims:'+what)}
function cMatMul(A,B){
  if(A[0].length!==B.length)throw new CalcErr('dims:mul');
  return A.map((r,i)=>B[0].map((_,j)=>r.reduce((s,x,k)=>cAdd(s,cMul(x,B[k][j])),F(0))));
}
const cT=A=>A[0].map((_,j)=>A.map(r=>r[j]));
// dla liczb dziesiętnych największy element w kolumnie
function cElim(A0,full,nv){
  const A=A0.map(r=>r.slice()),m=A.length,n=nv>0&&nv<A[0].length?nv:A[0].length;let row=0,sign=1;const piv=[];
  for(let j=0;j<n&&row<m;j++){
    let best=-1;
    for(let i=row;i<m;i++)if(!cZero(A[i][j])&&(best<0||Math.abs(toNum(A[i][j]))>Math.abs(toNum(A[best][j]))))best=i;
    if(best<0)continue;
    if(best!==row){[A[row],A[best]]=[A[best],A[row]];sign=-sign}
    const pv=A[row][j];
    if(full){A[row]=A[row].map(x=>cDiv(x,pv))}
    for(let i=full?0:row+1;i<m;i++){if(i===row||cZero(A[i][j]))continue;const f=cDiv(A[i][j],A[row][j]);A[i]=A[i].map((x,k)=>cAdd(x,cMul(f,A[row][k]),-1))}
    piv.push(j);row++;
  }
  return {A,rank:row,sign,piv};
}
function cDet(A){
  if(A.length!==A[0].length)throw new CalcErr('square');
  const e=cElim(A,false);if(e.rank<A.length)return F(0);
  let d=e.sign>0?F(1):F(-1);for(let i=0;i<A.length;i++)d=cMul(d,e.A[i][i]);return d;
}
function cInv(A){
  if(A.length!==A[0].length)throw new CalcErr('square');
  const n=A.length,e=cElim(A.map((r,i)=>[...r,...r.map((_,j)=>F(i===j?1:0))]),true);
  if(e.piv.length<n||e.piv[n-1]!==n-1)throw new CalcErr('singular');
  return e.A.map(r=>r.slice(n));
}
const unit=a=>a.map((r,i)=>r.map((_,j)=>F(i===j?1:0)));
function cMatPow(A,b){
  if(!isFr(b)||b.d!==1)throw new CalcErr('matpow');
  if(A.length!==A[0].length)throw new CalcErr('square');
  let R=unit(A),B=b.n<0?cInv(A):A;
  for(let k=0;k<Math.abs(b.n);k++)R=cMatMul(R,B);
  return R;
}
const RAD=Math.PI/180;
function cTrig(f,x,deg){
  const v=toNum(x),a=deg?v*RAD:v;
  const r={sin:Math.sin,cos:Math.cos,tg:Math.tan,tan:Math.tan,ctg:t=>1/Math.tan(t),cot:t=>1/Math.tan(t)}[f](a);
  // 0, ±1/2, ±1 dokładnie
  const h=Math.round(r*2);if(Math.abs(r*2-h)<1e-12)return F(h,2);
  if(!Number.isFinite(r)||Math.abs(r)>1e15)throw new CalcErr('nan');
  return r;
}
function cArc(f,x,deg){
  const v=toNum(x),r={arcsin:Math.asin,asin:Math.asin,arccos:Math.acos,acos:Math.acos,arctg:Math.atan,arctan:Math.atan,atan:Math.atan}[f](v);
  if(Number.isNaN(r))throw new CalcErr('nan');
  return deg?r/RAD:r;
}
function calcEval(n,env,o){
  const ev=x=>calcEval(x,env,o);
  switch(n.t){
    case 'lit':return n.v;
    case 'num':{
      if(/e/i.test(n.v)){const x=+n.v;return Number.isInteger(x)&&Math.abs(x)<SAFE?F(x):x}
      const [a,b='']=n.v.split('.'),s=a+b;return frOk(+s,10**b.length)?F(parseInt(s,10),10**b.length):+n.v;
    }
    case 'var':{
      if(env.has(n.n))return env.get(n.n);
      if(n.n==='pi'||n.n==='π')return Math.PI;
      if(n.n==='e')return Math.E;
      throw Object.assign(new CalcErr('var'),{name:n.n});
    }
    case 'neg':{const a=ev(n.a);if(isSys(a))throw new CalcErr('scalar');return isMat(a)?{mat:a.mat.map(r=>r.map(cNeg)),...(a.bar?{bar:a.bar}:{})}:cNeg(a)}
    case 'bin':return calcBin(n.o,ev(n.a),ev(n.b));
    case 'pow':{const a=ev(n.a),b=ev(n.b);if(isSys(a)||isSys(b))throw new CalcErr('scalar');if(isMat(b))throw new CalcErr('matexp');return isMat(a)?{mat:cMatPow(a.mat,b)}:cPowS(a,b)}
    case 'post':{
      const a=ev(n.a);
      if(isSys(a))throw new CalcErr('scalar');
      if(n.o==='T'){if(!isMat(a))return a;return {mat:cT(a.mat)}}
      if(isMat(a))throw new CalcErr('scalar');
      if(n.o==='°')return o.deg?a:cMul(a,Math.PI/180);
      if(n.o==='%')return cDiv(a,F(100));
      const v=toNum(a);if(v<0||v>170||Math.round(v)!==v)throw new CalcErr('fact');
      let r=F(1);for(let k=2;k<=v;k++)r=cMul(r,F(k));return r;
    }
    case 'mat':{
      const rows=n.rows.map(r=>r.map(x=>{const v=ev(x);if(isMat(v)||isSys(v))throw new CalcErr('nested');return v}));
      if(!rows.length||rows.some(r=>r.length!==rows[0].length))throw new CalcErr('ragged');
      return n.bar?{mat:rows,bar:n.bar}:{mat:rows};
    }
    case 'call':{
      const a=ev(n.a),f=n.f;
      if(isSys(a))throw new CalcErr('scalar');
      if(f==='abs'&&isMat(a))return cDet(a.mat);
      if(f==='solve'){
        let Ab,nv;
        if(n.b){
          const b=ev(n.b);if(!isMat(a)||!isMat(b))throw new CalcErr('needmat');
          const bv=b.mat[0].length===1?b.mat:b.mat.length===1?b.mat[0].map(x=>[x]):null;
          if(!bv||a.mat.length!==bv.length)throw new CalcErr('dims:solve');
          Ab=a.mat.map((r,i)=>[...r,...bv[i]]);nv=a.mat[0].length;
        }else{
          if(!isMat(a))throw new CalcErr('needmat');
          nv=a.bar>0&&a.bar<a.mat[0].length?a.bar:a.mat[0].length-1;
          if(nv<1||a.mat[0].length-nv!==1)throw new CalcErr('solve');
          Ab=a.mat;
        }
        const toFr=x=>isFr(x)?x:F(Math.round(toNum(x)*1e4),1e4);
        Ab=Ab.map(r=>r.map(toFr));
        const names=stdNames(nv),res=rref(Ab,nv),sol=sysSolution(res,nv);
        return {sys:{Ab,nv,names,res,sol}};
      }
      if(f==='norm'||C_FUN2.has(f)){
        const vec=v=>{if(!isMat(v)||v.mat.length>1&&v.mat[0].length>1)throw new CalcErr('vec');return v.mat.flat()};
        const u=vec(a);
        const dotP=(p,q)=>{if(p.length!==q.length)throw new CalcErr('dims:dot');return p.reduce((s,x,i)=>cAdd(s,cMul(x,q[i])),F(0))};
        if(f==='norm'){
          const s=dotP(u,u),v=toNum(s);
          if(isFr(s)){const rn=Math.round(Math.sqrt(s.n)),rd=Math.round(Math.sqrt(s.d));if(rn*rn===s.n&&rd*rd===s.d)return F(rn,rd)}
          return Math.sqrt(v);
        }
        const b=ev(n.b);if(isSys(b))throw new CalcErr('scalar');
        const w=vec(b);
        if(f==='dot')return dotP(u,w);
        if(f==='cross'){
          if(u.length!==3||w.length!==3)throw new CalcErr('vec3');
          return {mat:[[cAdd(cMul(u[1],w[2]),cMul(u[2],w[1]),-1),cAdd(cMul(u[2],w[0]),cMul(u[0],w[2]),-1),cAdd(cMul(u[0],w[1]),cMul(u[1],w[0]),-1)]]};
        }
        if(f==='proj'){
          const dd=dotP(w,w);if(cZero(dd))throw new CalcErr('div0');
          const k=cDiv(dotP(u,w),dd),out=w.map(x=>cMul(k,x));
          return b.mat.length>1?{mat:out.map(x=>[x])}:{mat:[out]};
        }
        const nu=Math.sqrt(toNum(dotP(u,u))),nw=Math.sqrt(toNum(dotP(w,w)));
        if(nu<1e-15||nw<1e-15)throw new CalcErr('div0');
        const c=Math.max(-1,Math.min(1,toNum(dotP(u,w))/(nu*nw))),rad=Math.acos(c),r=o.deg?rad/RAD:rad;
        if(o.deg){const rd=Math.round(r);if(Math.abs(r-rd)<1e-10)return F(rd)}
        return r;
      }
      if(['det','inv','rank','rz','tr','rref'].includes(f)){
        if(!isMat(a))throw new CalcErr('needmat');
        if(f==='det')return cDet(a.mat);
        if(f==='inv')return {mat:cInv(a.mat)};
        if(f==='rank'||f==='rz')return F(cElim(a.mat,false).rank);
        if(f==='tr'){if(a.mat.length!==a.mat[0].length)throw new CalcErr('square');return a.mat.reduce((s,r,i)=>cAdd(s,r[i]),F(0))}
        return a.bar?{mat:cElim(a.mat,true,a.bar).A,bar:a.bar}:{mat:cElim(a.mat,true).A};
      }
      if(isMat(a))throw new CalcErr('scalar');
      if(f==='abs')return isFr(a)?a.abs():Math.abs(a);
      if(f==='sqrt'||f==='√'){
        const v=toNum(a);if(v<0)throw new CalcErr('nan');
        if(isFr(a)){const rn=Math.round(Math.sqrt(a.n)),rd=Math.round(Math.sqrt(a.d));if(rn*rn===a.n&&rd*rd===a.d)return F(rn,rd)}
        return Math.sqrt(v);
      }
      if(['sin','cos','tg','tan','ctg','cot'].includes(f))return cTrig(f,a,o.deg&&!hasPi(n.a));
      if(['arcsin','asin','arccos','acos','arctg','arctan','atan'].includes(f))return cArc(f,a,o.deg);
      const v=toNum(a);
      if(f==='exp')return Math.exp(v);
      if(v<=0)throw new CalcErr('log');
      if(f==='log2'){const r=Math.log2(v);return Math.abs(r-Math.round(r))<1e-12?F(Math.round(r)):r}
      if(f==='log'||f==='lg'){const r=Math.log10(v);return Math.abs(r-Math.round(r))<1e-12?F(Math.round(r)):r}
      return Math.log(v);
    }
  }
  throw new CalcErr('?');
}
const hasPi=n=>!!n&&(n.t==='var'&&/π|^pi$/.test(n.n)||n.t==='lit'&&!!n.pi||['a','b'].some(k=>n[k]&&typeof n[k]==='object'&&hasPi(n[k])));
function calcBin(op,a,b){
  if(isSys(a)||isSys(b))throw new CalcErr('scalar');
  const A=isMat(a),B=isMat(b);
  if(op==='+'||op==='-'){
    const s=op==='+'?1:-1;
    if(A&&B){mDims(a.mat,b.mat,'add');return {mat:a.mat.map((r,i)=>r.map((x,j)=>cAdd(x,b.mat[i][j],s)))}}
    if(A||B)throw new CalcErr('matnum');
    return cAdd(a,b,s);
  }
  if(op==='*'){
    if(A&&B)return {mat:cMatMul(a.mat,b.mat)};
    if(A)return {mat:a.mat.map(r=>r.map(x=>cMul(x,b)))};
    if(B)return {mat:b.mat.map(r=>r.map(x=>cMul(a,x)))};
    return cMul(a,b);
  }
  if(B)throw new CalcErr('matdiv');
  if(A)return {mat:a.mat.map(r=>r.map(x=>cDiv(x,b)))};
  return cDiv(a,b);
}
function cSysShow(sy){
  const {names,res,sol}=sy;
  if(res.type==='none')return $t('sprzeczny (brak rozwiązań)','inconsistent (no solutions)');
  const lfStr=f=>{
    const p=[];
    names.forEach((v,j)=>{const c=f.c[j];if(c.z)return;const a=c.abs();p.push([c.n<0,(a.one?'':a.str())+nmHtml(v)])});
    if(!f.k.z||!p.length)p.unshift([f.k.n<0,f.k.abs().str()]);
    return p.map(([ng,b],i)=>(i?(ng?' − ':' + '):(ng?'−':''))+b).join('');
  };
  if(res.type==='one')return names.map((v,j)=>`${nmHtml(v)} = ${sol.forms[j].k.str()}`).join(', ');
  const pv=names.map((v,j)=>sol.free.includes(j)?null:`${nmHtml(v)} = ${lfStr(sol.forms[j])}`).filter(Boolean);
  return pv.join(', ')+(pv.length?', ':'')+sol.free.map(j=>nmHtml(names[j])).join(', ')+' ∈ ℝ';
}
function cSame(a,b,tol=0){
  if(isSys(a)||isSys(b))return isSys(a)&&isSys(b)&&cSysShow(a.sys)===cSysShow(b.sys);
  if(isMat(a)||isMat(b))return isMat(a)&&isMat(b)&&a.mat.length===b.mat.length&&a.mat[0].length===b.mat[0].length&&a.mat.every((r,i)=>r.every((x,j)=>cSame(x,b.mat[i][j],tol)));
  if(isFr(a)&&isFr(b)&&a.n===b.n&&a.d===b.d)return true;
  const x=toNum(a),y=toNum(b);
  return Math.abs(x-y)<=tol+1e-9*Math.max(1,Math.abs(x),Math.abs(y));
}

function cBaseDec(ip,fp,base){
  let n=BigInt(parseInt(ip,base)),d=1n;const B=BigInt(base);
  for(const c of fp){n=n*B+BigInt(parseInt(c,16));d*=B}
  let k=0,dd=d;while(dd>1n){dd/=2n;k++} // d = 2^k
  const m=n*5n**BigInt(k),s=m.toString().padStart(k+1,'0');
  return k?s.slice(0,s.length-k)+'.'+s.slice(s.length-k):s;
}
// część ułamkowa: mnożymy przez podstawę
function cBaseDigits(v,base,max=24){
  const ip=Math.floor(v.n/v.d),out=[];let n=v.n-ip*v.d;
  while(n&&out.length<max){n*=base;out.push(Math.floor(n/v.d));n%=v.d}
  return {ip,ds:out,more:n!==0};
}
function cBaseStr(v,base){
  const x=cBaseDigits(v,base),dg=d=>d.toString(base).toUpperCase();
  return dg(x.ip)+(x.ds.length?','.replace(',',LANG.cur==='en'?'.':',')+x.ds.map(dg).join('')+(x.more?'…':''):'');
}

const cDec=s=>(LANG.cur==='en'?s:s.replace('.',',')).replace(/^-/,'−');
function cInt(n,grp){
  const s=String(Math.abs(n)),g=grp&&s.length>4&&/^\d+$/.test(s)?s.replace(/\B(?=(\d{3})+$)/g,LANG.cur==='en'?',':' '):s;
  return (n<0?'−':'')+g;
}
function cNum(x){
  if(x===0||Object.is(x,-0))return {s:'0',ex:true};
  const ax=Math.abs(x),close=y=>Math.abs(y-x)<=1e-12*ax;
  if(ax>=1e9||ax<1e-4){const e=Math.floor(Math.log10(ax)),m=+(x/10**e).toPrecision(5);return {s:`${cDec(String(m))}·10<sup>${e<0?'−'+(-e):e}</sup>`,ex:close(m*10**e)}}
  const y=+x.toPrecision(6);return {s:cDec(String(y)),ex:close(y)};
}
const cNumF=x=>{const q=cNum(x);return q.ex?{eq:q.s}:{ap:q.s}};
// mianownik 2^a·5^b ma skończone rozwinięcie
function cTerm(v){
  let d=v.d,a=0,b=0;while(d%2===0){d/=2;a++}while(d%5===0){d/=5;b++}
  const k=Math.max(a,b);if(d!==1||k>8)return null;
  let m=BigInt(v.n)*(10n**BigInt(k)/BigInt(v.d));const neg=m<0n;if(neg)m=-m;
  const s=m.toString().padStart(k+1,'0');
  return (neg?'-':'')+s.slice(0,s.length-k)+'.'+s.slice(s.length-k);
}
function cFmt(v,dec,grp){
  if(isFr(v)){
    if(v.d===1)return {eq:cInt(v.n,grp)};
    const t=cTerm(v),fr=`${v.n<0?'−':''}${Math.abs(v.n)}/${v.d}`;
    if(dec)return t?{eq:cDec(t)}:cNumF(v.n/v.d);
    return t?{eq:fr,eq2:cDec(t)}:{eq:fr,ap:cDec(String(+(v.n/v.d).toPrecision(4)))};
  }
  if(!Number.isFinite(v))throw new CalcErr('nan');
  const r=Math.round(v);
  if(r!==0&&Math.abs(v-r)<1e-10*Math.abs(v)&&Math.abs(v)<1e15)return {eq:cInt(r,grp)};
  return cNumF(v);
}
function calcShow(v,dec,short){
  if(isSys(v))return '= '+cSysShow(v.sys);
  if(isMat(v)){
    let ap=false;
    const cell=x=>{const f=cFmt(x,dec,false);if(f.eq)return f.eq;ap=true;return f.ap};
    const rowS=r=>v.bar>0&&v.bar<r.length?r.slice(0,v.bar).map(cell).join(' ')+' | '+r.slice(v.bar).map(cell).join(' '):r.map(cell).join(' ');
    const body=v.mat.map(rowS).join('; ');
    return (ap?'≈ [':'= [')+body+']';
  }
  const f=cFmt(v,dec,true);
  if(!f.eq)return '≈ '+f.ap;
  return '= '+f.eq+(short?'':(f.eq2?' = '+f.eq2:'')+(f.ap?' ≈ '+f.ap:''));
}
function calcErrText(e){
  const m=e.message,k=m.split(':')[0];
  if(k==='var')return $t(`nieznana zmienna ${e.name}`,`unknown variable ${e.name}`);
  return {div0:$t('dzielenie przez 0','division by 0'),nan:$t('poza dziedziną','outside the domain'),log:$t('logarytm z liczby ≤ 0','logarithm of a number ≤ 0'),
    dims:$t('wymiary macierzy nie pasują','the matrix sizes do not match'),square:$t('macierz nie jest kwadratowa','the matrix is not square'),
    singular:$t('macierz nieodwracalna (det = 0)','the matrix is not invertible (det = 0)'),matpow:$t('potęga macierzy musi być całkowita','a matrix power must be an integer'),
    needmat:$t('tu potrzebna jest macierz','a matrix is needed here'),scalar:$t('tu potrzebna jest liczba','a number is needed here'),
    matnum:$t('nie dodaje się liczby do macierzy','a number cannot be added to a matrix'),matdiv:$t('nie dzieli się przez macierz','you cannot divide by a matrix'),
    ragged:$t('wiersze macierzy mają różne długości','the matrix rows have different lengths'),fact:$t('silnia tylko z liczb 0–170','factorial only of 0–170'),
    matexp:$t('wykładnik nie może być macierzą','the exponent cannot be a matrix'),nested:$t('element macierzy nie może być macierzą','a matrix entry cannot be a matrix'),
    base:$t('ta cyfra nie pasuje do systemu liczby','a digit does not fit the number base'),int:$t('tu potrzebna jest liczba ≥ 0','a number ≥ 0 is needed here'),
    vec:$t('tu potrzebny jest wektor (np. [1 2 3])','a vector is needed here (e.g. [1 2 3])'),
    vec3:$t('iloczyn wektorowy działa tylko w ℝ³ (3 współrzędne)','cross product only works in ℝ³ (3 coordinates)'),
    solve:$t('do układu potrzebna jedna kolumna wyrazów wolnych','need one constants column to solve a system'),
    args:$t('zła liczba argumentów funkcji','wrong number of function arguments')}[k]||$t('błąd','error');
}
const C_UNITS=new Set('m s g kg dag mg t km cm mm dm µm μm nm h min ms µs μs ns N kN mN J kJ MJ eV W kW MW Pa kPa hPa MPa bar Hz kHz MHz GHz V mV kV A mA Ω kΩ K mol l L ml C rad B kB KB MB GB TB KiB MiB GiB b kb Mb Gb bit bps'.split(' '));
const cUnit=u=>u==='°C'||u.length<=14&&u.split(/[/·*]/).every(p=>C_UNITS.has(p.replace(/(\^[-−]?\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)$/,'')));
const C_UNIT_RE=/^(.*?[\d)\]°!%])\s*([^\s\d()[\]+\-−*·×÷/:^|'=.,]\S*)$/;
function calcJoin(text){
  const raw=String(text).split('\n'),clean=s=>s.replace(/(^|\s)(#|\/\/).*$/,'').trim();
  const bal=s=>(s.match(/\[/g)||[]).length-(s.match(/\]/g)||[]).length,out=[];
  const nameEq=new RegExp(`^(?:[${C_L}][${C_L}0-9]*\\s*=|->|→|~)$`);
  for(let i=0;i<raw.length;i++){
    let s=clean(raw[i]),j0=i;
    if(nameEq.test(s)){let k=i+1;while(k<raw.length&&!clean(raw[k]))k++;if(k<raw.length&&clean(raw[k]).startsWith('[')){s+=' '+clean(raw[k]);j0=k}}
    if(bal(s)>0||j0>i){
      let j=j0,acc=s;
      while(bal(acc)>0&&j+1<raw.length&&j-i<30){const n=clean(raw[j+1]);if(/[=[]/.test(n))break;j++;if(!n)continue;acc+=(/[;[]$/.test(acc)||/^[;\]]/.test(n)?' ':'; ')+n}
      if(bal(acc)===0&&j>i){for(let k=i;k<j;k++)out.push({src:'',cont:true});out.push({src:acc});i=j;continue}
    }
    out.push({src:clean(raw[i])});
  }
  return out;
}
function calcLines(text,o={deg:true}){
  const env=new Map(),decV=new Set();let lastMat=null;
  const known=x=>env.has(x)||C_FUN.has(x)||x==='pi'||x==='π';
  const isDec=s=>/\d[.,]\d/.test(s)||(s.match(C_IDS)||[]).some(x=>decV.has(x));
  const has=x=>env.has(x);
  const parse=s=>{try{return calcParse(calcTokens(cNorm(s),has),has)}catch(e){if(e.message==='base'||e.message==='args'||e.message==='ragged')throw e;return null}};
  const value=src=>{
    src=src.trim();
    const bm=src.match(/^(bin|hex|oct)(?:\s*\((.+)\)|\s+(.+))$/i);
    if(bm){
      const r=value(bm[2]||bm[3]);if(!r)return null;
      if(!isFr(r.v)&&typeof r.v!=='number'||isMat(r.v)||isSys(r.v)||toNum(r.v)<0)throw new CalcErr('int');
      if(!isFr(r.v))r.v=F(Math.round(r.v*1e6),1e6);
      return {...r,base:{bin:2,hex:16,oct:8}[bm[1].toLowerCase()],lit:false,litMat:false};
    }
    if(!/[\d+\-−*/·×÷:^()[\]√!°%|'⁰¹²³⁴⁵⁶⁷⁸⁹⁻ᵀ]/.test(src)&&!(src.match(C_IDS)||[]).every(known))return null;
    const ast=parse(src);let err=null;
    const litMat=!!ast&&ast.t==='mat'&&ast.rows.every(r=>r.every(c=>c.t==='num'||c.t==='neg'&&c.a.t==='num'));
    if(ast){try{return {v:calcEval(ast,env,o),unit:'',lit:C_LIT.test(src),litMat,src}}catch(e){err=e}}
    if(!ast||err.message==='var'){
      const um=src.match(C_UNIT_RE),a2=um&&cUnit(um[2])?parse(um[1]):null;
      if(a2)return {v:calcEval(a2,env,o),unit:um[2],lit:C_LIT.test(um[1].trim()),litMat:false,src:um[1].trim()};
    }
    if(!ast)return null;
    if(err.message==='var'&&err.name&&err.name.length>=3&&!/\d/.test(err.name))return null;
    throw err;
  };
  const show=(r,dec,short)=>{
    if(r.base)return `= ${cBaseStr(r.v,r.base)}<sub>${r.base}</sub>`;
    return calcShow(r.v,dec,short)+(r.unit&&!isMat(r.v)&&!isSys(r.v)?' '+escH(r.unit):'');
  };
  const dims=v=>v.bar>0&&v.bar<v.mat[0].length?$t(`macierz ${v.mat.length}×${v.bar}|${v.mat[0].length-v.bar}`,`${v.mat.length}×${v.bar}|${v.mat[0].length-v.bar} augmented`):$t(`macierz ${v.mat.length}×${v.mat[0].length}`,`${v.mat.length}×${v.mat[0].length} matrix`);
  const fail=e=>({kind:'err',cls:'err',html:e instanceof CalcErr?calcErrText(e):$t('błąd','error')});
  const setAns=(v,dec)=>{env.set('ans',v);if(dec)decV.add('ans');else decV.delete('ans');if(isMat(v))lastMat=v};
  return calcJoin(text).map(L=>{
    if(L.cont||!L.src)return null;
    let line=L.src.replace(/^(?:[a-zA-Z]|\d{1,2})[).]\s+/,'');
    const lab=line.match(/^([^:\d=()[\]]+):\s*(.+)$/);
    if(lab&&/\p{L}{2,}/u.test(lab[1])&&!(lab[1].match(C_IDS)||[]).every(known))line=lab[2];
    const sm=line.match(new RegExp(`^([${C_L}][${C_L}0-9]*)\\s*(\\[[^\\[\\]]*\\])$`));
    if(sm&&!C_FUN.has(sm[1])&&!env.has(sm[1]))line=`${sm[1]} = ${sm[2]}`;
    if(!line)return null;
    const ctx={env:new Map(env),deg:!!o.deg};
    try{
      const gm=line.match(/^(?:->|→|~)\s*(.+)$/);
      if(gm){
        const r=value(gm[1]);if(!r||!isMat(r.v))return null;
        if(!lastMat)return {kind:'err',cls:'err',html:$t('najpierw wpisz macierz wyżej','type a matrix above first')};
        const toFrM=M_=>M_.every(rw_=>rw_.every(isFr))?M_:M_.map(rw_=>rw_.map(x=>isFr(x)?x:F(Math.round(toNum(x)*1e4),1e4)));
        const prevM=lastMat,A=toFrM(prevM.mat),B=toFrM(r.v.mat),st=checkChain([A,B])[0];
        setAns(r.v,false);
        const gs={prev:A,cur:B,bar:r.v.bar||prevM.bar||0,st};
        if(st.ok)return {kind:'check',cls:'ok',ok:true,gaussStep:gs,html:$t('poprawny krok Gaussa','valid Gauss step'),verdict:$t('poprawny krok','valid step'),...ctx};
        if(st.dims)return {kind:'check',cls:'bad',ok:false,gaussStep:gs,html:$t('błąd: inny wymiar macierzy','mistake: different matrix size'),verdict:$t('błąd kroku','step error'),...ctx};
        if(st.lost)return {kind:'check',cls:'bad',ok:false,gaussStep:gs,html:$t('błąd: rząd spadł (zgubiony wiersz)','mistake: rank dropped (lost row)'),verdict:$t('błąd kroku','step error'),...ctx};
        const o=st.bad[0];let det=$t(`błąd w ${rw(o.i)}`,`mistake in ${rw(o.i)}`);
        if(o.g){const wq=o.g.ok.map((v,q)=>v?null:q).filter(q=>q!==null);det+=` (${opText(o.g.d)}: `+wq.map(q=>$t(`kol. ${q+1} → ${o.g.exp[q].str()}`,`col. ${q+1} → ${o.g.exp[q].str()}`)).join(', ')+')'}
        return {kind:'check',cls:'bad',ok:false,gaussStep:gs,html:det,verdict:$t('błąd kroku','step error'),...ctx};
      }
      const m=line.match(C_ASG);
      if(m&&!C_FUN.has(m[1])){
        let r;
        try{r=value(m[2])}catch(e){env.delete(m[1]);throw e}
        if(!r)return null;
        const dec=isDec(m[2]);
        env.set(m[1],r.v);if(dec)decV.add(m[1]);else decV.delete(m[1]);
        setAns(r.v,dec);
        if(r.litMat)return {kind:'note',cls:'note',html:dims(r.v),bar:r.v.bar||0,rhs:r.v.bar?r.v.mat[0].length-r.v.bar:0,name:m[1],src:r.src,dec,...ctx};
        if(r.lit)return null;
        return {kind:'val',cls:'',html:show(r,dec),name:m[1],src:r.src,unit:r.unit,base:r.base,dec,...ctx};
      }
      const sides=line.replace(/≈/g,'=').split('=');
      if(sides.length===2&&!sides[1].trim()){
        const r=value(sides[0]);const dec=isDec(sides[0]);
        if(r)setAns(r.v,dec);
        return r?{kind:'val',cls:'',html:show(r,dec),src:r.src,unit:r.unit,base:r.base,dec,...ctx}:null;
      }
      if(sides.length===2&&sides[0].trim()){
        let L,Rv;
        try{L=value(sides[0]);Rv=value(sides[1])}catch(e){if(e.message==='var')return null;throw e}
        if(!L||!Rv)return null;
        const dec=isDec(line),lit=s=>C_LIT.test(s.trim()),kd=s=>{const q=s.trim().match(/[.,](\d+)$/);return lit(s)&&q?q[1].length:0};
        const base={kind:'check',sides:[L.src,Rv.src],lv:L.v,rv:Rv.v,dec,...ctx};
        if(cSame(L.v,Rv.v))return {...base,cls:'ok',ok:true,html:$t('zgadza się','correct'),verdict:$t('zgadza się','correct')};
        const k=Math.max(kd(sides[0]),kd(sides[1]));
        if(k&&cSame(L.v,Rv.v,0.5*10**-k))return {...base,cls:'ok',ok:true,round:k,html:$t('zgadza się po zaokrągleniu','correct after rounding'),verdict:$t('zgadza się po zaokrągleniu','correct after rounding')};
        const tell=$t('lewa strona ','the left side ')+show(L,dec,true)+(lit(sides[1])?'':$t(', prawa ',', the right side ')+show(Rv,dec,true));
        return {...base,cls:'bad',ok:false,html:$t('nie zgadza się: ','does not match: ')+tell,verdict:$t('nie zgadza się','does not match')};
      }
      if(sides.length>1)return null;
      const r=value(line);if(!r)return null;
      const dec=isDec(line);
      if(!r.lit)setAns(r.v,dec);
      if(r.litMat)return {kind:'note',cls:'note',html:dims(r.v),bar:r.v.bar||0,rhs:r.v.bar?r.v.mat[0].length-r.v.bar:0,src:r.src,dec,...ctx};
      return r.lit?null:{kind:'val',cls:'',html:show(r,dec),src:r.src,unit:r.unit,base:r.base,dec,...ctx};
    }catch(e){return fail(e)}
  });
}
const calcText=(text,o)=>calcLines(text,o).map(r=>r&&{html:r.html,cls:r.cls,kind:r.kind,verdict:r.verdict});
function calcExample(){
  return $t('# Wynik pojawia się obok.\n1/2 + 1/3\nv0 = 72/3,6\ns = v0^2/(2·4)\nA = [2 1\n5 3]\ndet(A)\nA^-1\n2/3 + 1/4 = 11/12\n',
    '# Results show at line ends\n1/2 + 1/3\nv0 = 72/3.6\ns = v0^2/(2·4)\nA = [2 1\n5 3]\ndet(A)\nA^-1\n2/3 + 1/4 = 11/12\n');
}
const CALC_OLD_EXAMPLES=[
  '# Wynik pojawia się obok.\n1/2 + 1/3\nA = [2 1; 5 3]\ndet(A)\nA^-1\nA*A^-1\n2/3 + 1/4 = 11/12\n',
  '# Results show at line ends\n1/2 + 1/3\nA = [2 1; 5 3]\ndet(A)\nA^-1\nA*A^-1\n2/3 + 1/4 = 11/12\n',
  '# Wynik pojawia się obok.\n# 72 km/h na m/s:\nv0 = 72/3,6\na = 4 m/s²\ns = v0^2/(2a)\ng = 9,81\nt = 2v0·sin(30°)/g\n',
  '# Results show at line ends\n# 72 km/h in m/s:\nv0 = 72/3.6\na = 4 m/s²\ns = v0^2/(2a)\ng = 9.81\nt = 2v0·sin(30°)/g\n',
  '# Prawa: r = 4, w = 2, x = 1\nr = 4\nw = 2\nx = 1\nr+w+x\nr+x\n# rwxr-xr-x jako bity:\noct(0b111101101)\n# Hosty w sieci /24:\n2^8 - 2\n',
  '# Permissions: r=4, w=2, x=1\nr = 4\nw = 2\nx = 1\nr+w+x\nr+x\n# rwxr-xr-x as bits:\noct(0b111101101)\n# Hosts in a /24 network:\n2^8 - 2\n'];
