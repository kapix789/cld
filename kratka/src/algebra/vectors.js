const vecH=v=>'('+v.map(x=>typeof x==='string'?x:x.html()).join(', ')+')';
const vLab=(n,i)=>i?`<i>${n}</i><sub>${i}</sub>`:`<i>${n}</i>`;
const vecGivenH=g=>`<div class="given">${g.map(([l,v])=>`<span class="gv">${l} = ${vecH(v)}</span>`).join('')}</div>`;
const vRank=A=>rref(A.map(r=>[...r,F(0)]),A[0].length).rank;
const vCols=vs=>M.make(vs[0].length,vs.length,(i,j)=>vs[j][i]);
const vLinComb=(cs,vs)=>vs[0].map((_,q)=>vs.reduce((s,v,i)=>s.add(v[q].mul(cs[i])),F(0)));
const vDot=(u,v)=>u.reduce((s,x,i)=>s.add(x.mul(v[i])),F(0));
const vecBasisH=(lab,vs)=>`<span class="gv">${lab} = (${vs.map(vecH).join(', ')})</span>`;

function vecSubspaceTopic(){
  const a=pick([-3,-2,-1,1,2,3]),b=pick([-3,-2,-1,1,2,3]),c=pick([-3,-2,-1,1,2,3]),d=pick([-4,-3,-2,-1,1,2,3,4]);
  const lin3=(p,q,r)=>lfHtml({c:[F(p),F(q),F(r)],k:F(0)},['x','y','z'],false);
  const lin2=(p,q)=>lfHtml({c:[F(p),F(q)],k:F(0)},['x','y'],false);
  const opts=[
    $t('Tak — jest podprzestrzenią wektorową','Yes — it is a vector subspace'),
    $t('Nie — nie zawiera wektora zerowego','No — it does not contain the zero vector'),
    $t('Nie — zawiera wektor zerowy, ale nie jest zamknięty na mnożenie przez skalar','No — it contains the zero vector, but is not closed under scalar multiplication'),
    $t('Nie — zawiera wektor zerowy, ale nie jest zamknięty na dodawanie wektorów','No — it contains the zero vector, but is not closed under vector addition'),
  ];
  const sec=$t('Podprzestrzeń wektorowa','Vector subspace');
  const C=pick([
    ()=>{
      const eq=`${lin3(a,b,c)} = 0`;
      const def=`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : ${eq} }`;
      return {def,ok:0,
        checks:[
          $t(`<b>Wektor zerowy:</b> podstawiamy (0, 0, 0) → 0 = 0, więc <b>0</b> ∈ <i>W</i>.`,`<b>Zero vector:</b> substituting (0, 0, 0) gives 0 = 0, so <b>0</b> ∈ <i>W</i>.`),
          $t(`<b>Dodawanie:</b> jeśli <i>u</i>, <i>v</i> ∈ <i>W</i>, to dla <i>u</i> + <i>v</i> lewa strona jest sumą dwóch zer, czyli 0 + 0 = 0 ⇒ <i>u</i> + <i>v</i> ∈ <i>W</i>.`,`<b>Addition:</b> if <i>u</i>, <i>v</i> ∈ <i>W</i>, then for <i>u</i> + <i>v</i> the left-hand side is 0 + 0 = 0 ⇒ <i>u</i> + <i>v</i> ∈ <i>W</i>.`),
          $t(`<b>Mnożenie przez skalar:</b> dla α ∈ ℝ dostajemy α·0 = 0 ⇒ α<i>u</i> ∈ <i>W</i>.`,`<b>Scalar multiplication:</b> for α ∈ ℝ we get α·0 = 0 ⇒ α<i>u</i> ∈ <i>W</i>.`),
        ],
        why:$t('Zbiór rozwiązań jednorodnego równania liniowego (prawa strona równa 0) zawsze jest podprzestrzenią wektorową.','The solution set of a homogeneous linear equation (right-hand side equal to 0) is always a vector subspace.')};
    },
    ()=>{
      const eq1=`${lin2(a,b)} = 0`,eq2=`${lfHtml({c:[F(b),F(c)],k:F(0)},['y','z'],false)} = 0`;
      const def=`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : ${eq1} ${$t('i','and')} ${eq2} }`;
      return {def,ok:0,
        checks:[
          $t(`<b>Wektor zerowy:</b> (0, 0, 0) spełnia oba równania jednorodne, więc <b>0</b> ∈ <i>W</i>.`,`<b>Zero vector:</b> (0, 0, 0) satisfies both homogeneous equations, so <b>0</b> ∈ <i>W</i>.`),
          $t(`<b>Dodawanie:</b> suma dwóch rozwiązań jednorodnego układu liniowego znów daje 0 w obu równaniach.`,`<b>Addition:</b> the sum of two solutions of a homogeneous linear system again gives 0 in both equations.`),
          $t(`<b>Mnożenie przez skalar:</b> pomnożenie współrzędnych przez α mnoży obie lewe strony przez α, więc zostaje 0.`,`<b>Scalar multiplication:</b> multiplying the coordinates by α multiplies both left-hand sides by α, leaving 0.`),
        ],
        why:$t('Zbiór rozwiązań każdego jednorodnego układu równań liniowych jest podprzestrzenią wektorową.','The solution set of any homogeneous linear system is a vector subspace.')};
    },
    ()=>{
      const e2=lfHtml({c:[F(a),F(b)],k:F(0)},['t','s'],false),e3=lfHtml({c:[F(c)],k:F(0)},['s'],false);
      const def=`<i>W</i> = { (<i>t</i>, ${e2}, ${e3}) : <i>t</i>, <i>s</i> ∈ ℝ } ⊂ ℝ<sup>3</sup>`;
      return {def,ok:0,
        checks:[
          $t(`<b>Wektor zerowy:</b> dla <i>t</i> = 0, <i>s</i> = 0 dostajemy (0, 0, 0) ∈ <i>W</i>.`,`<b>Zero vector:</b> for <i>t</i> = 0, <i>s</i> = 0 we get (0, 0, 0) ∈ <i>W</i>.`),
          $t(`<b>Postać liniowa:</b> (<i>t</i>, ${e2}, ${e3}) = <i>t</i>·(1, ${F(a).html()}, 0) + <i>s</i>·(0, ${F(b).html()}, ${F(c).html()}), czyli <i>W</i> = lin{(1, ${F(a).html()}, 0), (0, ${F(b).html()}, ${F(c).html()})}.`,`<b>Linear form:</b> (<i>t</i>, ${e2}, ${e3}) = <i>t</i>·(1, ${F(a).html()}, 0) + <i>s</i>·(0, ${F(b).html()}, ${F(c).html()}), so <i>W</i> = span{(1, ${F(a).html()}, 0), (0, ${F(b).html()}, ${F(c).html()})}.`),
          $t(`<b>Zamkniętość:</b> powłoka liniowa wektorów jest zawsze zamknięta na dodawanie i mnożenie przez skalar.`,`<b>Closure:</b> the linear span of vectors is always closed under addition and scalar multiplication.`),
        ],
        why:$t('Każdy zbiór postaci lin{…} (kombinacje liniowe bez wyrazu wolnego) jest podprzestrzenią wektorową.','Every linear span (linear combinations without a constant term) is a vector subspace.')};
    },
    ()=>{
      const eq=`${lin3(a,b,c)} = ${F(d).html()}`;
      const def=`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : ${eq} }`;
      return {def,ok:1,
        checks:[
          $t(`<b>Sprawdzamy wektor zerowy (0, 0, 0):</b> lewa strona daje 0, a prawa to ${F(d).html()} ≠ 0.`,`<b>Check the zero vector (0, 0, 0):</b> the left-hand side gives 0, while the right-hand side is ${F(d).html()} ≠ 0.`),
          $t(`Zatem <b>0</b> ∉ <i>W</i>, co od razu wyklucza bycie podprzestrzenią.`,`Therefore <b>0</b> ∉ <i>W</i>, which immediately rules out being a subspace.`),
        ],
        why:$t('Każda podprzestrzeń wektorowa musi zawierać wektor zerowy. Równanie niejednorodne (wyraz wolny ≠ 0) nie przechodzi przez zero.','Every vector subspace must contain the zero vector. A non-homogeneous equation (constant term ≠ 0) does not pass through zero.')};
    },
    ()=>{
      const e2=lfHtml({c:[F(a)],k:F(d)},['t'],false);
      const def=`<i>W</i> = { (<i>t</i>, ${e2}, <i>s</i>) : <i>t</i>, <i>s</i> ∈ ℝ } ⊂ ℝ<sup>3</sup>`;
      return {def,ok:1,
        checks:[
          $t(`<b>Sprawdzamy (0, 0, 0):</b> pierwsza współrzędna daje <i>t</i> = 0, wtedy druga wynosi ${F(d).html()} ≠ 0.`,`<b>Check (0, 0, 0):</b> the first coordinate forces <i>t</i> = 0, and then the second is ${F(d).html()} ≠ 0.`),
          $t(`Zatem (0, 0, 0) ∉ <i>W</i> — wyraz wolny ${F(d).html()} przesuwa zbiór poza początek układu.`,`Hence (0, 0, 0) ∉ <i>W</i> — the constant term ${F(d).html()} shifts the set away from the origin.`),
        ],
        why:$t('Brak wektora zerowego oznacza, że <i>W</i> nie jest podprzestrzenią wektorową (jest podprzestrzenią afiniczną).','Missing the zero vector means <i>W</i> is not a vector subspace (it is an affine subspace).')};
    },
    ()=>{
      const v=pick([
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>x</i> ≥ 0 }`,u:'(1, 0, 0)',al:'−1',au:'(−1, 0, 0)',
          add:$t('Jeśli <i>x</i><sub>1</sub> ≥ 0 i <i>x</i><sub>2</sub> ≥ 0, to <i>x</i><sub>1</sub> + <i>x</i><sub>2</sub> ≥ 0, więc dodawanie działa.','If <i>x</i><sub>1</sub> ≥ 0 and <i>x</i><sub>2</sub> ≥ 0, then <i>x</i><sub>1</sub> + <i>x</i><sub>2</sub> ≥ 0, so addition holds.')},
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>x</i> + <i>y</i> ≥ 0 }`,u:'(1, 1, 0)',al:'−1',au:'(−1, −1, 0)',
          add:$t('Suma dwóch nierówności nieujemnych nadal jest ≥ 0, więc dodawanie działa.','The sum of two non-negative quantities is still ≥ 0, so addition holds.')},
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>x</i>, <i>y</i>, <i>z</i> ∈ ℤ }`,u:'(1, 0, 0)',al:'1/2',au:'(1/2, 0, 0)',
          add:$t('Suma liczb całkowitych jest całkowita, więc dodawanie działa.','The sum of integers is an integer, so addition holds.')},
      ]);
      return {def:v.def,ok:2,
        checks:[
          $t(`<b>Wektor zerowy:</b> (0, 0, 0) ∈ <i>W</i>.`,`<b>Zero vector:</b> (0, 0, 0) ∈ <i>W</i>.`),
          $t(`<b>Dodawanie:</b> ${v.add}`,`<b>Addition:</b> ${v.add}`),
          $t(`<b>Mnożenie przez skalar (kontrprzykład):</b> wektor <i>u</i> = ${v.u} ∈ <i>W</i>, ale ${v.al}·<i>u</i> = ${v.au} ∉ <i>W</i>.`,`<b>Scalar multiplication (counterexample):</b> <i>u</i> = ${v.u} ∈ <i>W</i>, but ${v.al}·<i>u</i> = ${v.au} ∉ <i>W</i>.`),
        ],
        why:$t('Podprzestrzeń nad ℝ musi być zamknięta na mnożenie przez <b>każdą</b> liczbę rzeczywistą (również ujemne i ułamki).','A subspace over ℝ must be closed under multiplication by <b>every</b> real number (including negatives and fractions).')};
    },
    ()=>{
      const v=pick([
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>xy</i> = 0 }`,u:'(1, 0, 0)',w:'(0, 1, 0)',s:'(1, 1, 0)',
          sc:$t('Jeśli <i>xy</i> = 0, to (α<i>x</i>)(α<i>y</i>) = α<sup>2</sup><i>xy</i> = 0, więc mnożenie przez skalar działa.','If <i>xy</i> = 0, then (α<i>x</i>)(α<i>y</i>) = α<sup>2</sup><i>xy</i> = 0, so scalar multiplication holds.')},
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>x</i><sup>2</sup> = <i>y</i><sup>2</sup> }`,u:'(1, 1, 0)',w:'(1, −1, 0)',s:'(2, 0, 0)',
          sc:$t('Jeśli <i>x</i><sup>2</sup> = <i>y</i><sup>2</sup>, to (α<i>x</i>)<sup>2</sup> = (α<i>y</i>)<sup>2</sup>, więc mnożenie przez skalar działa.','If <i>x</i><sup>2</sup> = <i>y</i><sup>2</sup>, then (α<i>x</i>)<sup>2</sup> = (α<i>y</i>)<sup>2</sup>, so scalar multiplication holds.')},
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : |<i>x</i>| = |<i>y</i>| }`,u:'(1, 1, 0)',w:'(1, −1, 0)',s:'(2, 0, 0)',
          sc:$t('Jeśli |<i>x</i>| = |<i>y</i>|, to |α<i>x</i>| = |α||<i>x</i>| = |α||<i>y</i>| = |α<i>y</i>|, więc mnożenie przez skalar działa.','If |<i>x</i>| = |<i>y</i>|, then |α<i>x</i>| = |α||<i>x</i>| = |α||<i>y</i>| = |α<i>y</i>|, so scalar multiplication holds.')},
        {def:`<i>W</i> = { (<i>x</i>, <i>y</i>, <i>z</i>) ∈ ℝ<sup>3</sup> : <i>xyz</i> = 0 }`,u:'(1, 1, 0)',w:'(0, 0, 1)',s:'(1, 1, 1)',
          sc:$t('Jeśli <i>xyz</i> = 0, to (α<i>x</i>)(α<i>y</i>)(α<i>z</i>) = α<sup>3</sup><i>xyz</i> = 0, więc mnożenie przez skalar działa.','If <i>xyz</i> = 0, then (α<i>x</i>)(α<i>y</i>)(α<i>z</i>) = α<sup>3</sup><i>xyz</i> = 0, so scalar multiplication holds.')},
      ]);
      return {def:v.def,ok:3,
        checks:[
          $t(`<b>Wektor zerowy:</b> (0, 0, 0) ∈ <i>W</i>.`,`<b>Zero vector:</b> (0, 0, 0) ∈ <i>W</i>.`),
          $t(`<b>Mnożenie przez skalar:</b> ${v.sc}`,`<b>Scalar multiplication:</b> ${v.sc}`),
          $t(`<b>Dodawanie (kontrprzykład):</b> <i>u</i> = ${v.u} ∈ <i>W</i> i <i>v</i> = ${v.w} ∈ <i>W</i>, ale <i>u</i> + <i>v</i> = ${v.s} ∉ <i>W</i>.`,`<b>Addition (counterexample):</b> <i>u</i> = ${v.u} ∈ <i>W</i> and <i>v</i> = ${v.w} ∈ <i>W</i>, but <i>u</i> + <i>v</i> = ${v.s} ∉ <i>W</i>.`),
        ],
        why:$t('Zbiór to suma dwóch lub więcej płaszczyzn — skalowanie zostaje na tej samej płaszczyźnie, ale suma wektorów z różnych płaszczyzn wychodzi poza zbiór.','The set is a union of planes — scaling stays on the same plane, but adding vectors from different planes leaves the set.')};
    },
  ])();
  const body=`<div class="eq">${C.def}</div>`;
  const sol=`<ul class="rules">${C.checks.map(x=>`<li>${x}</li>`).join('')}</ul><div class="line res">${opts[C.ok]}</div><p class="mute">${C.why}</p>`;
  const fr=()=>[
    {sec,t:$t('Sprawdzamy 3 warunki podprzestrzeni','Checking the 3 subspace conditions'),
      x:$t('Podzbiór <i>W</i> jest podprzestrzenią wektorową wtedy i tylko wtedy, gdy: (1) <b>0</b> ∈ <i>W</i>, (2) dla <i>u</i>, <i>v</i> ∈ <i>W</i> jest <i>u</i> + <i>v</i> ∈ <i>W</i>, (3) dla <i>u</i> ∈ <i>W</i> i α ∈ ℝ jest α<i>u</i> ∈ <i>W</i>.','A subset <i>W</i> is a vector subspace if and only if: (1) <b>0</b> ∈ <i>W</i>, (2) for <i>u</i>, <i>v</i> ∈ <i>W</i> we have <i>u</i> + <i>v</i> ∈ <i>W</i>, (3) for <i>u</i> ∈ <i>W</i> and α ∈ ℝ we have α<i>u</i> ∈ <i>W</i>.'),
      S:body,C:[...C.checks.map(h=>({h,full:true,wrap:true})),{h:`<b>${opts[C.ok]}</b>`,full:true,wrap:true}],
      U:[...C.checks.map((_,k)=>({t:.5+k*1.3,line:k})),{t:.5+C.checks.length*1.3,line:C.checks.length}]}
  ];
  return {q:$t('Czy zbiór <i>W</i> jest podprzestrzenią wektorową?','Is the set <i>W</i> a vector subspace?'),body,
    ans:{kind:'choice',opts,ok:[C.ok],expl:C.why},sol,fr,
    hint:$t('Sprawdź po kolei: 1) czy (0, 0, 0) należy do <i>W</i>; 2) czy po dodaniu dwóch wektorów z <i>W</i> zostajemy w <i>W</i>; 3) czy po pomnożeniu przez −1 lub 1/2 zostajemy w <i>W</i>.','Check in order: 1) whether (0, 0, 0) belongs to <i>W</i>; 2) whether adding two vectors from <i>W</i> stays in <i>W</i>; 3) whether multiplying by −1 or 1/2 stays in <i>W</i>.')};
}

function genBasisVecs(n){
  const A=richUni(n);
  return Array.from({length:n},(_,j)=>A.map(r=>r[j]));
}
function vecCombTopic(){
  const n=Math.random()<.35?2:3,vs=genBasisVecs(n);
  let cs;for(;;){cs=Array.from({length:n},()=>F(rich(-3,4,.15)));if(cs.filter(x=>!x.z).length>=Math.min(2,n))break}
  const v=vLinComb(cs,vs),names=Array.from({length:n},(_,k)=>'a'+(k+1)),labs=Array.from({length:n},(_,k)=>`<i>α</i><sub>${k+1}</sub>`);
  const A=vCols(vs),Ab=A.map((r,i)=>[...r,v[i]]);
  const combEq=labs.map((l,k)=>`${l}${vLab('v',k+1)}`).join(' + ')+' = <i>v</i>';
  const body=vecGivenH([...vs.map((u,k)=>[vLab('v',k+1),u]),['<i>v</i>',v]])+`<div class="eq">${combEq}</div>`;
  const checkStr=cs.map((c,k)=>`${fmt(c)}·${vecH(vs[k])}`).join(' + ')+' = '+vecH(v);
  const sol=()=>{
    const g=gaussSys(Ab,names);
    return $t(`<p>Zapisujemy warunek ${combEq} po współrzędnych — dostajemy układ równań na współczynniki ${labs.join(', ')} (w kolumnach macierzy stoją wektory ${vs.map((_,k)=>vLab('v',k+1)).join(', ')}):</p>`,`<p>Writing ${combEq} coordinate by coordinate gives a system of equations for ${labs.join(', ')} (the columns of the matrix are ${vs.map((_,k)=>vLab('v',k+1)).join(', ')}):</p>`)
      +`<div class="sysbox">${sysHtml(abRows(Ab,n),names)}</div>`+g.html
      +$t(`<h3>Odpowiedź i sprawdzenie</h3>`,`<h3>Answer and check</h3>`)
      +`<div class="line res">${labs.map((l,k)=>`${l} = ${cs[k].html()}`).join(', &nbsp; ')}</div>`
      +`<div class="line">${checkStr}</div>`;
  };
  const fr=()=>{
    const sec=$t('Kombinacja liniowa','Linear combination');
    const out=[{sec,t:$t('Zapisujemy układ równań','Writing the system of equations'),
      x:$t(`Szukamy liczb ${labs.join(', ')}, dla których ${combEq}. Wektory ${vs.map((_,k)=>vLab('v',k+1)).join(', ')} wpisujemy jako <b>kolumny</b> macierzy, a <i>v</i> za kreskę.`,`We look for ${labs.join(', ')} such that ${combEq}. Place ${vs.map((_,k)=>vLab('v',k+1)).join(', ')} as the <b>columns</b> of the matrix and <i>v</i> after the bar.`),
      S:`<div class="sysbox">${sysHtml(abRows(Ab,n),names)}</div>`}];
    out.push(...sysGaussFrames(Ab,names,sec,true));
    out.push({sec,t:$t('Sprawdzenie kombinacji','Checking the combination'),
      x:$t('Podstawiamy wyznaczone współczynniki i sprawdzamy, czy wychodzi wektor <i>v</i>.','Substitute the coefficients to verify we get the vector <i>v</i>.'),
      C:[{h:`<b>${labs.map((l,k)=>`${l} = ${cs[k].html()}`).join(', &nbsp; ')}</b>`,full:true},{h:checkStr,full:true}],
      U:[{t:.4,line:0},{t:1.4,line:1}]});
    return out;
  };
  return {q:$t('Zapisz wektor <i>v</i> jako kombinację liniową podanych wektorów','Write the vector <i>v</i> as a linear combination of the given vectors'),
    body,ans:{kind:'vec',v:cs,labs},get sol(){return sol()},fr,
    hint:$t(`Ułóż układ równań z warunku ${combEq}: wektory wpisz jako kolumny macierzy [<i>v</i><sub>1</sub> … | <i>v</i>] i rozwiąż metodą Gaussa.`,`Set up the system from ${combEq}: put the vectors as columns of [<i>v</i><sub>1</sub> … | <i>v</i>] and solve by Gaussian elimination.`)};
}

function genDep3(dim){
  for(;;){
    const v1=Array.from({length:dim},()=>F(rich(-3,4))),v2=Array.from({length:dim},()=>F(rich(-3,4)));
    if(vRank([v1,v2])<2)continue;
    const k1=F(pick([-2,-1,1,2])),k2=F(pick([-2,-1,1,2]));
    const v3=vLinComb([k1,k2],[v1,v2]);
    if(v3.every(x=>Math.abs(x.n)<=8)&&v3.some(x=>!x.z)){
      const vs=[v1,v2,v3];
      for(let i=vs.length-1;i>0;i--){const j=rnd(0,i);[vs[i],vs[j]]=[vs[j],vs[i]]}
      return vs;
    }
  }
}
function vecLinTopic(){
  const mode=pick(['sq_ind','sq_dep','r4_ind','r4_dep','too_many']);
  let vs,dim,indep;
  if(mode==='sq_ind'){dim=3;vs=genBasisVecs(3);indep=true}
  else if(mode==='sq_dep'){dim=3;vs=genDep3(3);indep=false}
  else if(mode==='r4_ind'){
    dim=4;indep=true;
    for(;;){vs=Array.from({length:3},()=>Array.from({length:4},()=>F(rich(-3,4))));if(vRank(vs)===3&&planMax(elimPlan(vs,4,{down:true,norm:false}))<=12)break}
  }else if(mode==='r4_dep'){
    dim=4;indep=false;vs=genDep3(4);
  }else{
    dim=3;indep=false;vs=[...genBasisVecs(3),Array.from({length:3},()=>F(rich(-3,4)))];
  }
  const opts=[$t('Liniowo niezależne','Linearly independent'),$t('Liniowo zależne','Linearly dependent')];
  const body=vecGivenH(vs.map((u,k)=>[vLab('v',k+1),u]));
  const sec=$t('Liniowa niezależność','Linear independence');
  const sol=()=>{
    if(mode==='too_many')return $t(`<p>Mamy <b>4</b> wektory w przestrzeni ℝ<sup>3</sup>, której wymiar wynosi <b>3</b>.</p><p>W przestrzeni ℝ<sup><i>n</i></sup> każdy układ złożony z więcej niż <i>n</i> wektorów jest automatycznie <b>liniowo zależny</b> (bo rz <i>A</i> ≤ 3 &lt; 4).</p><div class="line res">${opts[1]}</div>`,
      `<p>We have <b>4</b> vectors in ℝ<sup>3</sup>, whose dimension is <b>3</b>.</p><p>In ℝ<sup><i>n</i></sup>, any set of more than <i>n</i> vectors is automatically <b>linearly dependent</b> (since rank <i>A</i> ≤ 3 &lt; 4).</p><div class="line res">${opts[1]}</div>`);
    const A=vs;
    if(dim===3){
      const d=detF(A);
      return $t(`<p>Wpisujemy wektory jako wiersze macierzy 3×3 i liczymy wyznacznik (można też wpisać jako kolumny — det <i>A</i><sup>T</sup> = det <i>A</i>):</p>`,`<p>Put the vectors as rows of a 3×3 matrix and compute its determinant (columns give the same result since det <i>A</i><sup>T</sup> = det <i>A</i>):</p>`)
        +`<div class="line">det <i>A</i> = ${matH(A,{det:true})}</div>${detText(A,'det <i>A</i>')}`
        +$t(`<div class="line res">det <i>A</i> ${d.z?'= 0 ⇒ wektory są <b>liniowo zależne</b>':'≠ 0 ⇒ wektory są <b>liniowo niezależne</b>'}</div>`,`<div class="line res">det <i>A</i> ${d.z?'= 0 ⇒ the vectors are <b>linearly dependent</b>':'≠ 0 ⇒ the vectors are <b>linearly independent</b>'}</div>`);
    }
    const r=vRank(A);
    return $t(`<p>Wektory mają po 4 współrzędne, więc macierz nie jest kwadratowa (3×4) — zamiast wyznacznika liczymy <b>rząd macierzy</b> eliminacją Gaussa:</p>`,`<p>The vectors have 4 coordinates, so the matrix is not square (3×4) — instead of a determinant we compute the <b>rank</b> by Gaussian elimination:</p>`)
      +rankHtml(A)+$t(`<div class="line res">rz <i>A</i> = ${r} ${r===vs.length?'= 3 (liczba wektorów) ⇒ <b>liniowo niezależne</b>':'&lt; 3 (liczba wektorów) ⇒ <b>liniowo zależne</b>'}</div>`,`<div class="line res">rank <i>A</i> = ${r} ${r===vs.length?'= 3 (number of vectors) ⇒ <b>linearly independent</b>':'&lt; 3 (number of vectors) ⇒ <b>linearly dependent</b>'}</div>`);
  };
  const fr=()=>{
    if(mode==='too_many')return [{sec,t:$t('Więcej wektorów niż wymiar przestrzeni','More vectors than the space dimension'),
      x:$t('W ℝ<sup>3</sup> maksymalna liczba wektorów liniowo niezależnych to 3. Tu mamy 4 wektory, więc bez żadnego liczenia wiemy, że są liniowo zależne.','In ℝ<sup>3</sup> the maximum number of linearly independent vectors is 3. Here we have 4 vectors, so without any computation they must be linearly dependent.'),
      S:body,C:[{h:$t('4 wektory &gt; dim ℝ<sup>3</sup> = 3 ⇒ <b>liniowo zależne</b>','4 vectors &gt; dim ℝ<sup>3</sup> = 3 ⇒ <b>linearly dependent</b>'),full:true}],U:[{t:.5,line:0}]}];
    if(dim===3){
      const d=detF(vs),out=[{sec,t:$t('Układamy macierz z wektorów','Building a matrix from the vectors'),
        x:$t('Mamy 3 wektory w ℝ<sup>3</sup>, więc tworzą macierz kwadratową 3×3. Wektory są liniowo niezależne wtedy i tylko wtedy, gdy det <i>A</i> ≠ 0.','We have 3 vectors in ℝ<sup>3</sup>, forming a 3×3 square matrix. The vectors are linearly independent if and only if det <i>A</i> ≠ 0.'),
        B:[bd(vs,{det:true,lab:'det <i>A</i>'})]}];
      out.push(...detFrames(vs,'det <i>A</i>',sec,true));
      out.push({sec,t:indep?$t('Liniowo niezależne','Linearly independent'):$t('Liniowo zależne','Linearly dependent'),
        x:indep?$t(`Wyznacznik det <i>A</i> = ${d.html()} ≠ 0, więc wektory są liniowo niezależne.`,`The determinant det <i>A</i> = ${d.html()} ≠ 0, so the vectors are linearly independent.`):$t('Wyznacznik det <i>A</i> = 0, więc co najmniej jeden wektor jest kombinacją liniową pozostałych — układ jest liniowo zależny.','The determinant det <i>A</i> = 0, so at least one vector is a linear combination of the others — the set is linearly dependent.'),
        C:[{h:`det <i>A</i> = ${d.html()} ${d.z?'= 0':'≠ 0'} ⇒ <b>${opts[indep?0:1]}</b>`,full:true}],U:[{t:.4,line:0}]});
      return out;
    }
    const r=vRank(vs),out=rankFrames(vs,sec);
    out.push({sec,t:indep?$t('Liniowo niezależne','Linearly independent'):$t('Liniowo zależne','Linearly dependent'),
      x:indep?$t('Rząd macierzy (3) jest równy liczbie wektorów (3), więc wektory są liniowo niezależne.','The rank (3) equals the number of vectors (3), so the vectors are linearly independent.'):$t(`Rząd macierzy (${r}) jest mniejszy niż liczba wektorów (3), więc wektory są liniowo zależne.`,`The rank (${r}) is less than the number of vectors (3), so the vectors are linearly dependent.`),
      C:[{h:$t(`rz <i>A</i> = ${r} ${indep?'= 3':'&lt; 3'} ⇒ <b>${opts[indep?0:1]}</b>`,`rank <i>A</i> = ${r} ${indep?'= 3':'&lt; 3'} ⇒ <b>${opts[indep?0:1]}</b>`),full:true}],U:[{t:.4,line:0}]});
    return out;
  };
  return {q:$t(`Zbadaj liniową niezależność wektorów w ℝ<sup>${dim}</sup>`,`Determine whether the vectors in ℝ<sup>${dim}</sup> are linearly independent`),
    body,ans:{kind:'choice',opts,ok:[indep?0:1]},get sol(){return sol()},fr,
    hint:mode==='too_many'?$t('Porównaj liczbę wektorów z wymiarem przestrzeni ℝ<sup>3</sup>.','Compare the number of vectors with the dimension of ℝ<sup>3</sup>.'):dim===3?$t('Wpisz wektory do macierzy 3×3 i policz wyznacznik: det ≠ 0 oznacza niezależność, det = 0 zależność.','Put the vectors into a 3×3 matrix and compute the determinant: det ≠ 0 means independent, det = 0 means dependent.'):$t('Wpisz wektory jako wiersze macierzy 3×4 i sprowadź do postaci schodkowej: jeśli rząd = 3, są niezależne.','Put the vectors as rows of a 3×4 matrix and reduce to row echelon form: if rank = 3, they are independent.')};
}

function vecParamTopic(){
  let P;
  for(;;){
    const B=M.make(3,3,()=>F(rich(-3,4))),k=rnd(0,2),j=rnd(0,2),coef=F(pick([1,1,1,-1,2]));
    const Ba=B.map((r,i)=>r.map((x,q)=>i===k?(q===j?coef:F(0)):x));
    const al=detF(Ba),be=detF(B);
    if(al.z)continue;
    const p0=be.neg().div(al);
    if(p0.d>2||Math.abs(p0.n)>7)continue;
    const cellH=lfHtml({c:[coef],k:B[k][j]},['p'],false);
    const S=B.map((r,i)=>r.map((x,q)=>i===k&&q===j?cellH:x.html()));
    const terms=[];
    for(let q=0;q<3;q++){
      const s=(k+q)%2?-1:1,Mi=minorOf(B,k,q),m=detF(Mi),f=F(s).mul(m);
      const a_=q===j?coef:F(0),b_=B[k][q];
      if(a_.z&&b_.z)continue;
      terms.push({i:k,j:q,s,Mi,m,e:q===j?cellH:b_.html(),ta:a_.mul(f),tb:b_.mul(f)});
    }
    P={B,k,j,coef,al,be,p0,S,terms};break;
  }
  const linP=(a,b)=>lfHtml({c:[a],k:b},['p']);
  const body=vecGivenH(P.S.map((r,i)=>[vLab('v',i+1),r]));
  const sec=$t('Zależność z parametrem','Dependence with a parameter');
  const eqSteps=[`${linP(P.al,P.be)} = 0`,`${P.al.one?'':P.al.eq(F(-1))?'−':P.al.html()}<i>p</i> = ${P.be.neg().html()}`,`<i>p</i> = <b>${P.p0.html()}</b>`];
  const sol=()=>{
    let h=$t(`<p>Trzy wektory w ℝ<sup>3</sup> są liniowo zależne wtedy i tylko wtedy, gdy wyznacznik z ich współrzędnych wynosi <b>0</b>.</p><div class="line">det <i>A</i> = ${matH(P.S,{det:true})} = 0</div><p>Rozwijamy względem wiersza ${P.k+1} (tego z parametrem <i>p</i>):</p>`,
      `<p>Three vectors in ℝ<sup>3</sup> are linearly dependent if and only if the determinant of their coordinates is <b>0</b>.</p><div class="line">det <i>A</i> = ${matH(P.S,{det:true})} = 0</div><p>Expand along row ${P.k+1} (the one containing <i>p</i>):</p>`);
    P.terms.forEach(o=>{
      h+=`<div class="line">(−1)<sup>${o.i+1}+${o.j+1}</sup> · (${o.e}) · ${matH(o.Mi,{det:true})} = ${fmt(F(o.s).mul(o.m))} · (${o.e}) = ${linP(o.ta,o.tb)}</div>`;
    });
    h+=`<div class="line">det <i>A</i> = ${linP(P.al,P.be)}</div>`+eqSteps.map((l,q)=>`<div class="line${q===2?' res':''}">${l}</div>`).join('');
    return h;
  };
  const fr=()=>{
    const out=[{sec,t:$t('Warunek liniowej zależności: det <i>A</i> = 0','Condition for linear dependence: det <i>A</i> = 0'),
      x:$t(`Wpisujemy wektory jako wiersze macierzy 3×3. Parametr <i>p</i> stoi w wierszu ${P.k+1}, więc rozwinięcie Laplace’a względem tego wiersza da równanie liniowe.`,`Write the vectors as rows of a 3×3 matrix. The parameter <i>p</i> is in row ${P.k+1}, so Laplace expansion along this row gives a linear equation.`),
      B:[bd(P.S,{det:true,lab:'det <i>A</i>',hl:{rows:{[P.k]:'src'}}})]}];
    P.terms.forEach((o,q)=>{
      const ml=`<i>M</i><sub>${o.i+1}${o.j+1}</sub>`;
      out.push({sec,t:$t(`Składnik ${q+1}: ${o.e}`,`Term ${q+1}: ${o.e}`),
        x:$t(`Skreślamy wiersz ${o.i+1} i kolumnę ${o.j+1}; znak to (−1)<sup>${o.i+1}+${o.j+1}</sup> = ${o.s>0?'+1':'−1'}.`,`Cross out row ${o.i+1} and column ${o.j+1}; the sign is (−1)<sup>${o.i+1}+${o.j+1}</sup> = ${o.s>0?'+1':'−1'}.`),
        B:[bd(P.S,{det:true,lab:'det <i>A</i>',hl:{rows:{[o.i]:'dim'},cols:{[o.j]:'dim'},cells:{[o.i+','+o.j]:'piv'}}}),bd(o.Mi,{det:true,lab:ml})],J:['→'],
        C:[{h:`det ${ml} = ${fmt(o.Mi[0][0])}·${fmt(o.Mi[1][1])} − ${fmt(o.Mi[0][1])}·${fmt(o.Mi[1][0])} = <b>${o.m.html()}</b>`,full:true},
          {h:`(${o.s>0?'+1':'−1'}) · ${fmt(o.m)} · (${o.e}) = <b>${linP(o.ta,o.tb)}</b>`,full:true}],
        U:[{t:.5,line:0},{t:1.4,line:1}]});
    });
    out.push({sec,t:$t('Rozwiązujemy det <i>A</i> = 0','Solving det <i>A</i> = 0'),
      x:$t('Dodajemy składniki i przyrównujemy wyznacznik do zera.','Add the terms and set the determinant to zero.'),
      C:eqSteps.map(h=>({h,full:true})),U:eqSteps.map((_,q)=>({t:.4+q*.9,line:q}))});
    return out;
  };
  return {q:$t('Dla jakiej wartości parametru <i>p</i> podane wektory są liniowo zależne?','For what value of the parameter <i>p</i> are the given vectors linearly dependent?'),
    body,ans:{kind:'num',v:P.p0,lab:'<i>p</i>'},get sol(){return sol()},fr,
    hint:$t('Wpisz wektory jako wiersze (lub kolumny) macierzy 3×3 i rozwiąż równanie det <i>A</i> = 0.','Put the vectors as rows (or columns) of a 3×3 matrix and solve det <i>A</i> = 0.')};
}

function vecBasisTopic(){
  const n=pick([2,3,3]),kind=pick(['yes','yes','dep','dep','few','many']);
  let vs;
  if(kind==='yes')vs=genBasisVecs(n);
  else if(kind==='dep')vs=n===2?(()=>{const v=Array.from({length:2},()=>F(rich(-3,4,0)));const k=F(pick([-3,-2,2,3]));return [v,v.map(x=>x.mul(k))]})():genDep3(3);
  else if(kind==='few')vs=genBasisVecs(n).slice(0,n-1);
  else vs=[...genBasisVecs(n),Array.from({length:n},()=>F(rich(-3,4)))];
  const opts=[
    $t(`Tak — jest ich ${n} i są liniowo niezależne`,`Yes — there are ${n} of them and they are linearly independent`),
    $t(`Nie — jest ich ${n}, ale są liniowo zależne (det = 0)`,`No — there are ${n} of them, but they are linearly dependent (det = 0)`),
    $t(`Nie — za mało wektorów (nie generują całej ℝ<sup>${n}</sup>)`,`No — too few vectors (they do not span ℝ<sup>${n}</sup>)`),
    $t(`Nie — za dużo wektorów (w ℝ<sup>${n}</sup> muszą być liniowo zależne)`,`No — too many vectors (in ℝ<sup>${n}</sup> they must be linearly dependent)`),
  ];
  const okIdx={yes:0,dep:1,few:2,many:3}[kind];
  const body=vecGivenH(vs.map((u,k)=>[vLab('v',k+1),u]));
  const sec=$t('Baza przestrzeni','Basis of a space');
  const sol=()=>{
    if(kind==='few')return $t(`<p>Wymiar przestrzeni ℝ<sup>${n}</sup> to <b>${n}</b>, więc każda baza musi liczyć dokładnie ${n} wektory. Tu mamy tylko ${vs.length}.</p><div class="line res">${opts[2]}</div>`,
      `<p>The dimension of ℝ<sup>${n}</sup> is <b>${n}</b>, so every basis must have exactly ${n} vectors. Here we only have ${vs.length}.</p><div class="line res">${opts[2]}</div>`);
    if(kind==='many')return $t(`<p>Wymiar przestrzeni ℝ<sup>${n}</sup> to <b>${n}</b>. Tu mamy ${vs.length} wektory — w ℝ<sup>${n}</sup> więcej niż ${n} wektory nigdy nie są liniowo niezależne.</p><div class="line res">${opts[3]}</div>`,
      `<p>The dimension of ℝ<sup>${n}</sup> is <b>${n}</b>. Here we have ${vs.length} vectors — more than ${n} vectors in ℝ<sup>${n}</sup> are never linearly independent.</p><div class="line res">${opts[3]}</div>`);
    const d=detF(vs);
    return $t(`<p>1. Liczba wektorów wynosi ${n} = dim ℝ<sup>${n}</sup> — warunek liczebności jest spełniony.</p><p>2. Sprawdzamy liniową niezależność wyznacznikiem:</p>`,`<p>1. The number of vectors is ${n} = dim ℝ<sup>${n}</sup> — the count matches.</p><p>2. We check linear independence with the determinant:</p>`)
      +`<div class="line">det <i>A</i> = ${matH(vs,{det:true})}</div>${detText(vs,'det <i>A</i>')}`
      +`<div class="line res">det <i>A</i> = ${d.html()} ⇒ ${opts[okIdx]}</div>`;
  };
  const fr=()=>{
    if(kind==='few'||kind==='many')return [{sec,t:$t('Sprawdzamy liczbę wektorów','Checking the number of vectors'),
      x:$t(`Baza przestrzeni ℝ<sup>${n}</sup> musi mieć dokładnie <b>${n}</b> wektory liniowo niezależne. Tutaj mamy ${vs.length}.`,`A basis of ℝ<sup>${n}</sup> must have exactly <b>${n}</b> linearly independent vectors. Here we have ${vs.length}.`),
      S:body,C:[{h:`<b>${opts[okIdx]}</b>`,full:true}],U:[{t:.5,line:0}]}];
    const d=detF(vs),out=[{sec,t:$t(`Jest ${n} wektorów — sprawdzamy wyznacznik`,`There are ${n} vectors — checking the determinant`),
      x:$t(`Liczba wektorów zgadza się z dim ℝ<sup>${n}</sup> = ${n}. Wystarczy sprawdzić, czy są liniowo niezależne, czyli czy det <i>A</i> ≠ 0.`,`The vector count matches dim ℝ<sup>${n}</sup> = ${n}. It suffices to check linear independence, i.e. whether det <i>A</i> ≠ 0.`),
      B:[bd(vs,{det:true,lab:'det <i>A</i>'})]}];
    out.push(...detFrames(vs,'det <i>A</i>',sec,true));
    out.push({sec,t:$t('Wniosek','Conclusion'),x:kind==='yes'?$t(`det <i>A</i> = ${d.html()} ≠ 0, więc wektory są liniowo niezależne i tworzą bazę ℝ<sup>${n}</sup>.`,`det <i>A</i> = ${d.html()} ≠ 0, so the vectors are linearly independent and form a basis of ℝ<sup>${n}</sup>.`):$t(`det <i>A</i> = 0, więc wektory są liniowo zależne i nie tworzą bazy ℝ<sup>${n}</sup>.`,`det <i>A</i> = 0, so the vectors are linearly dependent and do not form a basis of ℝ<sup>${n}</sup>.`),
      C:[{h:`det <i>A</i> = ${d.html()} ⇒ <b>${opts[okIdx]}</b>`,full:true}],U:[{t:.4,line:0}]});
    return out;
  };
  return {q:$t(`Czy podany układ wektorów tworzy bazę przestrzeni ℝ<sup>${n}</sup>?`,`Does the given set of vectors form a basis of ℝ<sup>${n}</sup>?`),
    body,ans:{kind:'choice',opts,ok:[okIdx]},get sol(){return sol()},fr,
    hint:$t(`Baza ℝ<sup>${n}</sup> to dokładnie ${n} liniowo niezależne wektory. Najpierw policz wektory, a jeśli jest ich ${n}, sprawdź czy det ≠ 0.`,`A basis of ℝ<sup>${n}</sup> is exactly ${n} linearly independent vectors. First count the vectors; if there are ${n}, check whether det ≠ 0.`)};
}

function vecDimTopic(){
  const byEq=Math.random()<.5,sec=$t('Wymiar podprzestrzeni','Dimension of a subspace');
  if(!byEq){
    let A;
    for(;;){
      const [m,n]=pick([[3,3],[4,3],[3,4],[4,4]]),r=pick([2,2,Math.min(3,n)]);
      const base=Array.from({length:r},()=>Array.from({length:n},()=>F(rich(-3,4))));
      if(vRank(base)<r)continue;
      const rows=base.slice();let fail=false;
      while(rows.length<m){
        let row=null;
        for(let t=0;t<40&&!row;t++){const k=base.map(()=>rnd(-2,2));if(k.filter(x=>x).length<Math.min(2,r))continue;const c=vLinComb(k.map(x=>F(x)),base);if(c.every(x=>Math.abs(x.n)<=8)&&c.some(x=>!x.z))row=c}
        if(!row){fail=true;break}rows.push(row);
      }
      if(fail)continue;
      for(let i=rows.length-1;i>0;i--){const j=rnd(0,i);[rows[i],rows[j]]=[rows[j],rows[i]]}
      if(planMax(elimPlan(rows,n,{down:true,norm:false}))<=14){A=rows;break}
    }
    const r=vRank(A),n=A[0].length;
    const body=`<div class="eq" style="white-space:normal"><i>W</i> = ${$t('lin','span')} { ${A.map(vecH).join(', ')} } ⊂ ℝ<sup>${n}</sup></div>`;
    const sol=()=>$t(`<p>Wymiar powłoki liniowej <i>W</i> = lin{<i>v</i><sub>1</sub>, …} jest równy <b>rzędowi macierzy</b> utworzonej z tych wektorów (wierszowo lub kolumnowo). Sprowadzamy macierz do postaci schodkowej:</p>`,`<p>The dimension of the span <i>W</i> = span{<i>v</i><sub>1</sub>, …} equals the <b>rank of the matrix</b> formed by these vectors (as rows or columns). We reduce it to row echelon form:</p>`)
      +rankHtml(A)+`<div class="line res">dim <i>W</i> = ${$t('rz','rank')} <i>A</i> = <b>${r}</b></div>`;
    const fr=()=>{
      const out=rankFrames(A,sec);
      out.push({sec,t:`dim <i>W</i> = ${r}`,x:$t(`Niezerowe wiersze postaci schodkowej tworzą bazę podprzestrzeni <i>W</i>. Jest ich ${r}, więc dim <i>W</i> = ${r}.`,`The nonzero rows of the echelon form give a basis of <i>W</i>. There are ${r} of them, so dim <i>W</i> = ${r}.`),
        C:[{h:`dim <i>W</i> = ${$t('rz','rank')} <i>A</i> = <b>${r}</b>`,full:true}],U:[{t:.4,line:0}]});
      return out;
    };
    return {q:$t('Wyznacz wymiar podprzestrzeni <i>W</i>','Find the dimension of the subspace <i>W</i>'),
      body,ans:{kind:'num',v:F(r),lab:'dim <i>W</i>'},get sol(){return sol()},fr,
      hint:$t('Wpisz generatory jako wiersze macierzy i policz jej rząd metodą Gaussa: dim <i>W</i> = rz <i>A</i>.','Write the spanning vectors as rows of a matrix and compute its rank by Gaussian elimination: dim <i>W</i> = rank <i>A</i>.')};
  }
  let A,names;
  for(;;){
    const n=pick([3,4,4]),m=n===3?2:pick([2,3]),r=pick(m===2?[1,2,2]:[2,2,3]);
    names=n===3?['x','y','z']:['x','y','z','t'];
    const base=Array.from({length:r},()=>Array.from({length:n},()=>F(rich(-3,4))));
    if(vRank(base)<r)continue;
    const rows=base.slice();let fail=false;
    while(rows.length<m){
      let row=null;
      for(let t=0;t<40&&!row;t++){const k=base.map(()=>rnd(-2,2));if(k.filter(x=>x).length<Math.min(2,r))continue;const c=vLinComb(k.map(x=>F(x)),base);if(c.every(x=>Math.abs(x.n)<=8)&&c.some(x=>!x.z))row=c}
      if(!row){fail=true;break}rows.push(row);
    }
    if(fail)continue;
    for(let i=rows.length-1;i>0;i--){const j=rnd(0,i);[rows[i],rows[j]]=[rows[j],rows[i]]}
    if(planMax(elimPlan(rows,n,{down:true,norm:false}))<=12){A=rows;break}
  }
  const n=names.length,r=vRank(A),dim=n-r,Ab=A.map(row=>[...row,F(0)]);
  const body=`<div class="eq" style="white-space:normal"><i>W</i> = { (${names.map(nmHtml).join(', ')}) ∈ ℝ<sup>${n}</sup> : }</div><div class="sysbox">${sysHtml(abRows(Ab,n),names)}</div>`;
  const sol=()=>$t(`<p>Podprzestrzeń <i>W</i> to zbiór rozwiązań jednorodnego układu równań <i>AX</i> = 0 w ℝ<sup>${n}</sup>. Jej wymiar to liczba zmiennych swobodnych (parametrów): <b>dim <i>W</i> = <i>n</i> − rz <i>A</i></b>.</p>`,`<p>The subspace <i>W</i> is the solution set of the homogeneous system <i>AX</i> = 0 in ℝ<sup>${n}</sup>. Its dimension is the number of free variables (parameters): <b>dim <i>W</i> = <i>n</i> − rank <i>A</i></b>.</p>`)
    +rankHtml(A)+`<div class="line res">dim <i>W</i> = ${n} − ${r} = <b>${dim}</b></div>`;
  const fr=()=>{
    const out=rankFrames(A,sec);
    out.push({sec,t:`dim <i>W</i> = ${n} − ${r} = ${dim}`,
      x:$t(`W przestrzeni ℝ<sup>${n}</sup> mamy ${r} niezależne równania (rz <i>A</i> = ${r}), więc zostaje ${n} − ${r} = ${dim} ${pl(dim,'parametr swobodny','parametry swobodne','parametrów swobodnych')}.`,`In ℝ<sup>${n}</sup> there are ${r} independent equations (rank <i>A</i> = ${r}), leaving ${n} − ${r} = ${dim} free ${dim===1?'parameter':'parameters'}.`),
      C:[{h:`dim <i>W</i> = <i>n</i> − ${$t('rz','rank')} <i>A</i> = ${n} − ${r} = <b>${dim}</b>`,full:true}],U:[{t:.4,line:0}]});
    return out;
  };
  return {q:$t('Wyznacz wymiar podprzestrzeni <i>W</i> zadanej równaniami','Find the dimension of the subspace <i>W</i> defined by equations'),
    body,ans:{kind:'num',v:F(dim),lab:'dim <i>W</i>'},get sol(){return sol()},fr,
    hint:$t(`Dla jednorodnego układu równań w ℝ<sup>${n}</sup> wymiar zbioru rozwiązań wynosi dim <i>W</i> = ${n} − rz <i>A</i>. Uważaj na równania zależne!`,`For a homogeneous system in ℝ<sup>${n}</sup>, the dimension of the solution space is dim <i>W</i> = ${n} − rank <i>A</i>. Watch out for dependent equations!`)};
}

function vecCoordTopic(){
  const n=Math.random()<.35?2:3,bs=genBasisVecs(n);
  let cs;for(;;){cs=Array.from({length:n},()=>F(rich(-4,4,.15)));if(cs.filter(x=>!x.z).length>=Math.min(2,n))break}
  const v=vLinComb(cs,bs),names=Array.from({length:n},(_,k)=>'c'+(k+1));
  const A=vCols(bs),Ab=A.map((r,i)=>[...r,v[i]]);
  const body=`<div class="given">${vecBasisH('<i>B</i>',bs)}<span class="gv"><i>v</i> = ${vecH(v)}</span></div>`;
  const sec=$t('Współrzędne w bazie','Coordinates in a basis');
  const eqStr=names.map((nm,k)=>`${nmHtml(nm)}·${vecH(bs[k])}`).join(' + ')+' = '+vecH(v);
  const sol=()=>{
    const g=gaussSys(Ab,names);
    return $t(`<p>Współrzędne [<i>v</i>]<sub><i>B</i></sub> to liczby ${names.map(nmHtml).join(', ')}, dla których:</p>`,`<p>The coordinates [<i>v</i>]<sub><i>B</i></sub> are the numbers ${names.map(nmHtml).join(', ')} satisfying:</p>`)
      +`<div class="line">${eqStr}</div>`+g.html
      +`<div class="line res">[<i>v</i>]<sub><i>B</i></sub> = ${vecH(cs)}</div>`;
  };
  const fr=()=>{
    const out=[{sec,t:$t('Układamy równanie wektorowe','Setting up the vector equation'),
      x:$t('Wpisujemy wektory bazy <i>B</i> jako <b>kolumny</b> macierzy, a wektor <i>v</i> jako kolumnę wyrazów wolnych za kreską.','Place the basis vectors of <i>B</i> as the <b>columns</b> of the matrix and <i>v</i> as the right-hand side after the bar.'),
      S:`<div class="line">${eqStr}</div>`}];
    out.push(...sysGaussFrames(Ab,names,sec,true));
    out.push({sec,t:`[<i>v</i>]<sub><i>B</i></sub> = ${vecH(cs)}`,
      x:$t('Odczytane współczynniki tworzą wektor współrzędnych wektora <i>v</i> w bazie <i>B</i>.','The coefficients form the coordinate vector of <i>v</i> in the basis <i>B</i>.'),
      C:[{h:`<b>[<i>v</i>]<sub><i>B</i></sub> = ${vecH(cs)}</b>`,full:true}],U:[{t:.4,line:0}]});
    return out;
  };
  return {q:$t('Wyznacz współrzędne wektora <i>v</i> w bazie <i>B</i>','Find the coordinates of the vector <i>v</i> in the basis <i>B</i>'),
    body,ans:{kind:'vec',v:cs,lab:'[<i>v</i>]<sub><i>B</i></sub>',tuple:true},get sol(){return sol()},fr,
    hint:$t('Wpisz wektory bazy <i>B</i> jako kolumny macierzy i rozwiąż układ [<i>B</i> | <i>v</i>] metodą Gaussa.','Put the basis vectors of <i>B</i> as columns and solve [<i>B</i> | <i>v</i>] by Gaussian elimination.')};
}

function vecChangeTopic(){
  const n=Math.random()<.5?2:3;
  let Bmat,P,B2mat;
  for(;;){
    Bmat=richUni(n);
    if(n===2)P=unimod2();
    else{
      const sm=()=>Math.random()<.4?0:rnd(-2,2);
      const Lm=M.make(3,3,(i,j)=>F(i===j?1:i>j?sm():0)),Um=M.make(3,3,(i,j)=>F(i===j?pick([1,-1]):i<j?sm():0));
      P=M.mul(Lm,Um);
      if(M.eq(P,M.I(3)))continue;
    }
    B2mat=M.mul(Bmat,P);
    if(B2mat.flat().every(x=>Math.abs(x.n)<=12))break;
  }
  const bs=Array.from({length:n},(_,j)=>Bmat.map(r=>r[j]));
  const b2s=Array.from({length:n},(_,j)=>B2mat.map(r=>r[j]));
  const aug=Bmat.map((r,i)=>[...r,...B2mat[i]]);
  const body=`<div class="given">${vecBasisH('<i>B</i>',bs)}${vecBasisH('<i>B</i>′',b2s)}</div>`;
  const sec=$t('Macierz przejścia','Change-of-basis matrix');
  const sol=()=>{
    const plan=elimPlan(aug,n,{stop:true}),sp=X=>[X.map(r=>r.slice(0,n)),X.map(r=>r.slice(n))];
    let h=$t(`<p>Kolumnami macierzy przejścia <i>P</i><sub><i>B</i>→<i>B</i>′</sub> są współrzędne wektorów nowej bazy <i>B</i>′ w starej bazie <i>B</i>, czyli <i>B</i> · <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i>′.</p><p class="mute">Wpisujemy wektory obu baz jako <b>kolumny</b> do macierzy [<i>B</i> | <i>B</i>′] i eliminacją Gaussa sprowadzamy lewą część do <i>I</i>. Wtedy po prawej stoi <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i><sup>−1</sup><i>B</i>′.</p>`,
      `<p>The columns of the change-of-basis matrix <i>P</i><sub><i>B</i>→<i>B</i>′</sub> are the coordinates of the new basis <i>B</i>′ in the old basis <i>B</i>, i.e. <i>B</i> · <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i>′.</p><p class="mute">Write both bases as <b>columns</b> in [<i>B</i> | <i>B</i>′] and use Gaussian elimination to reduce the left side to <i>I</i>. Then <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i><sup>−1</sup><i>B</i>′ stands on the right.</p>`);
    h+=`<div class="line">${augHtml(Bmat,B2mat)}</div>`;
    planGroups(plan).forEach(gr=>{if(gr.key==='norm')h+=`<p class="mute">${normNote()}</p>`;h+=`<div class="ops">${gr.ops.join(', &nbsp;')}</div><div class="line">${augHtml(...sp(gr.A))}</div>`});
    return h+`<div class="line res"><i>P</i><sub><i>B</i>→<i>B</i>′</sub> = ${M.html(P)}</div>`;
  };
  const fr=()=>{
    const g=gaussFrames(aug,n,{mode:'inv',lab:'<i>B</i>',sec});
    g.frames[0]={sec,t:$t('Zapisujemy [<i>B</i> | <i>B</i>′]','Writing [<i>B</i> | <i>B</i>′]'),
      x:$t('Wektory bazy <i>B</i> wpisujemy jako kolumny przed kreską, a wektory nowej bazy <i>B</i>′ jako kolumny za kreską. Sprowadzamy lewą stronę do <i>I</i> — wtedy za kreską wyjdzie <i>P</i><sub><i>B</i>→<i>B</i>′</sub>.','Write the vectors of <i>B</i> as columns before the bar and the vectors of <i>B</i>′ as columns after the bar. Reduce the left side to <i>I</i> — then <i>P</i><sub><i>B</i>→<i>B</i>′</sub> appears after the bar.'),
      B:[bd(aug,{bar:n})]};
    const hl={};for(let i=0;i<n;i++)for(let j=n;j<2*n;j++)hl[i+','+j]='res';
    g.frames.push({sec,t:$t('Po prawej stoi macierz przejścia','The change-of-basis matrix is on the right'),
      x:$t('Lewa część to już <i>I</i>, więc za kreską mamy <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i><sup>−1</sup><i>B</i>′. Zachodzi wzór [<i>v</i>]<sub><i>B</i></sub> = <i>P</i><sub><i>B</i>→<i>B</i>′</sub>·[<i>v</i>]<sub><i>B</i>′</sub>.','The left side is now <i>I</i>, so after the bar we have <i>P</i><sub><i>B</i>→<i>B</i>′</sub> = <i>B</i><sup>−1</sup><i>B</i>′. The formula [<i>v</i>]<sub><i>B</i></sub> = <i>P</i><sub><i>B</i>→<i>B</i>′</sub>·[<i>v</i>]<sub><i>B</i>′</sub> holds.'),
      B:[bd(g.A,{bar:n,hl:{cells:hl}}),bd(P,{lab:'<i>P</i><sub><i>B</i>→<i>B</i>′</sub>'})],J:['→']});
    return g.frames;
  };
  return {q:$t('Wyznacz macierz przejścia <i>P</i><sub><i>B</i>→<i>B</i>′</sub> od bazy <i>B</i> do bazy <i>B</i>′','Find the change-of-basis matrix <i>P</i><sub><i>B</i>→<i>B</i>′</sub> from basis <i>B</i> to basis <i>B</i>′'),
    body,ans:{kind:'mat',M:P,lab:'<i>P</i><sub><i>B</i>→<i>B</i>′</sub>'},get sol(){return sol()},fr,
    hint:$t('Wpisz wektory bazy <i>B</i> jako kolumny przed kreską, a bazy <i>B</i>′ za kreską: [<i>B</i> | <i>B</i>′] → [<i>I</i> | <i>P</i><sub><i>B</i>→<i>B</i>′</sub>].','Put the vectors of <i>B</i> as columns before the bar and <i>B</i>′ after the bar: [<i>B</i> | <i>B</i>′] → [<i>I</i> | <i>P</i><sub><i>B</i>→<i>B</i>′</sub>].')};
}

const NORM_TUPLES=[
  [[1,2,2],3],[[2,3,6],7],[[1,4,8],9],[[3,4,0],5],[[2,6,9],11],[[4,4,7],9],
  [[1,1,1,1],2],[[1,2,2,4],5],[[2,2,2,2],4],[[1,2,4,2],5],[[2,3,6,0],7],[[1,1,5,3],6]
];
function vecOrtTopic(){
  const mode=pick(['dot','perp','perp','norm']),sec=$t('Iloczyn skalarny i długość','Dot product and length');
  if(mode==='dot'){
    const dim=pick([3,4]);
    const u=Array.from({length:dim},()=>F(rich(-5,5))),v=Array.from({length:dim},()=>F(rich(-5,5)));
    const ans=vDot(u,v),prods=u.map((x,i)=>x.mul(v[i]));
    const body=vecGivenH([['<i>u</i>',u],['<i>v</i>',v]]);
    const expr=u.map((x,i)=>`${fmt(x)}·${fmt(v[i])}`).join(' + '),sumS=prods.map(fmt).join(' + ');
    const sol=$t('<p>Iloczyn skalarny to suma iloczynów odpowiednich współrzędnych:</p>','<p>The dot product is the sum of products of corresponding coordinates:</p>')
      +`<div class="line">⟨<i>u</i>, <i>v</i>⟩ = ${expr}</div><div class="line res">= ${sumS} = <b>${ans.html()}</b></div>`
      +(ans.z?$t('<p class="mute">Iloczyn skalarny wynosi 0, więc wektory <i>u</i> i <i>v</i> są prostopadłe (ortogonalne).</p>','<p class="mute">The dot product is 0, so <i>u</i> and <i>v</i> are orthogonal.</p>'):'');
    const fr=()=>[{sec,t:$t('Liczymy iloczyn skalarny ⟨<i>u</i>, <i>v</i>⟩','Computing the dot product ⟨<i>u</i>, <i>v</i>⟩'),
      x:$t('Mnożymy pierwszą współrzędną przez pierwszą, drugą przez drugą itd., a potem wszystko dodajemy.','Multiply the first coordinates, the second coordinates, and so on, then add everything up.'),
      S:body,C:[...u.map((x,i)=>`${fmt(x)} · ${fmt(v[i])} = ${prods[i].html()}`),{h:`⟨<i>u</i>, <i>v</i>⟩ = ${sumS} = <b>${ans.html()}</b>`,full:true}],
      U:[...u.map((_,i)=>({t:.4+i*.6,line:i})),{t:.5+dim*.6,line:dim}]}];
    return {q:$t('Oblicz standardowy iloczyn skalarny ⟨<i>u</i>, <i>v</i>⟩','Compute the standard dot product ⟨<i>u</i>, <i>v</i>⟩'),
      body,ans:{kind:'num',v:ans,lab:'⟨<i>u</i>, <i>v</i>⟩'},sol,fr,
      hint:$t('Pomnóż odpowiednie współrzędne i zsumuj: ⟨<i>u</i>, <i>v</i>⟩ = <i>u</i><sub>1</sub><i>v</i><sub>1</sub> + <i>u</i><sub>2</sub><i>v</i><sub>2</sub> + …','Multiply corresponding coordinates and add: ⟨<i>u</i>, <i>v</i>⟩ = <i>u</i><sub>1</sub><i>v</i><sub>1</sub> + <i>u</i><sub>2</sub><i>v</i><sub>2</sub> + …')};
  }
  if(mode==='perp'){
    const dim=pick([3,4]);let u,v,idx,k0,restSum;
    for(;;){
      u=Array.from({length:dim},()=>F(rich(-5,5)));v=Array.from({length:dim},()=>F(rich(-5,5)));
      idx=rnd(0,dim-1);if(v[idx].z)continue;
      restSum=F(0);for(let i=0;i<dim;i++)if(i!==idx)restSum=restSum.add(u[i].mul(v[i]));
      k0=restSum.neg().div(v[idx]);
      if(k0.d<=2&&Math.abs(k0.n)<=9)break;
    }
    const uShow=u.map((x,i)=>i===idx?'<i>k</i>':x.html()),a=v[idx];
    const body=vecGivenH([['<i>u</i>',uShow],['<i>v</i>',v]]);
    const expr=uShow.map((x,i)=>`${i===idx?'<i>k</i>':fmt(u[i])}·${fmt(v[i])}`).join(' + ');
    const lin=lfHtml({c:[a],k:restSum},['k']);
    const lines=[`⟨<i>u</i>, <i>v</i>⟩ = ${expr} = 0`,`${lin} = 0`,`<i>k</i> = <b>${k0.html()}</b>`];
    const sol=$t('<p>Dwa wektory są prostopadłe (ortogonalne) wtedy i tylko wtedy, gdy ich iloczyn skalarny wynosi <b>0</b>:</p>','<p>Two vectors are orthogonal if and only if their dot product equals <b>0</b>:</p>')
      +lines.map((l,q)=>`<div class="line${q===2?' res':''}">${l}</div>`).join('');
    const fr=()=>[{sec,t:$t('Warunek ortogonalności: ⟨<i>u</i>, <i>v</i>⟩ = 0','Orthogonality condition: ⟨<i>u</i>, <i>v</i>⟩ = 0'),
      x:$t('Wektory <i>u</i> i <i>v</i> są prostopadłe dokładnie wtedy, gdy ⟨<i>u</i>, <i>v</i>⟩ = 0. Dostajemy równanie liniowe na <i>k</i>.','Vectors <i>u</i> and <i>v</i> are orthogonal precisely when ⟨<i>u</i>, <i>v</i>⟩ = 0. This gives a linear equation for <i>k</i>.'),
      S:body,C:lines.map(h=>({h,full:true})),U:lines.map((_,q)=>({t:.5+q*.9,line:q}))}];
    return {q:$t('Dla jakiej wartości <i>k</i> wektory <i>u</i> i <i>v</i> są ortogonalne (prostopadłe)?','For what value of <i>k</i> are the vectors <i>u</i> and <i>v</i> orthogonal?'),
      body,ans:{kind:'num',v:k0,lab:'<i>k</i>'},sol,fr,
      hint:$t('Ułóż równanie ⟨<i>u</i>, <i>v</i>⟩ = 0 i wyznacz <i>k</i>.','Set up the equation ⟨<i>u</i>, <i>v</i>⟩ = 0 and solve for <i>k</i>.')};
  }
  const [base,norm]=pick(NORM_TUPLES);
  const u=base.slice().sort(()=>Math.random()-.5).map(x=>F(x*(Math.random()<.45?-1:1)));
  const sqs=u.map(x=>x.mul(x)),sumSq=sqs.reduce((s,x)=>s.add(x),F(0));
  const body=vecGivenH([['<i>u</i>',u]]);
  const sqExpr=u.map(x=>`${fmt(x)}<sup>2</sup>`).join(' + '),sqVals=sqs.map(x=>x.html()).join(' + ');
  const sol=$t('<p>Długość (norma euklidesowa) wektora to pierwiastek z sumy kwadratów jego współrzędnych:</p>','<p>The length (Euclidean norm) of a vector is the square root of the sum of squares of its coordinates:</p>')
    +`<div class="line">‖<i>u</i>‖ = √(${sqExpr}) = √(${sqVals}) = √${sumSq.html()} = <b>${norm}</b></div>`;
  const fr=()=>[{sec,t:$t('Obliczamy długość wektora ‖<i>u</i>‖','Computing the length ‖<i>u</i>‖'),
    x:$t('Podnosimy każdą współrzędną do kwadratu, dodajemy i wyciągamy pierwiastek.','Square each coordinate, add them up, and take the square root.'),
    S:body,C:[{h:`‖<i>u</i>‖<sup>2</sup> = ${sqExpr} = ${sqVals} = ${sumSq.html()}`,full:true},{h:`‖<i>u</i>‖ = √${sumSq.html()} = <b>${norm}</b>`,full:true}],
    U:[{t:.5,line:0},{t:1.6,line:1}]}];
  return {q:$t('Oblicz długość (normę) wektora <i>u</i>','Compute the length (norm) of the vector <i>u</i>'),
    body,ans:{kind:'num',v:F(norm),lab:'‖<i>u</i>‖'},sol,fr,
    hint:$t('Wzór na długość: ‖<i>u</i>‖ = √(<i>u</i><sub>1</sub><sup>2</sup> + <i>u</i><sub>2</sub><sup>2</sup> + …).','Norm formula: ‖<i>u</i>‖ = √(<i>u</i><sub>1</sub><sup>2</sup> + <i>u</i><sub>2</sub><sup>2</sup> + …).')};
}

function vecKerImTopic(){
  let A;
  for(;;){
    const [m,n]=pick([[3,3],[3,4],[4,3]]),r=n===4?pick([2,2,3]):pick([1,2,2,3]);
    const base=Array.from({length:r},()=>Array.from({length:n},()=>F(rich(-3,4))));
    if(vRank(base)<r)continue;
    const rows=base.slice();let fail=false;
    while(rows.length<m){
      let row=null;
      for(let t=0;t<40&&!row;t++){const k=base.map(()=>rnd(-2,2));if(k.filter(x=>x).length<Math.min(2,r))continue;const c=vLinComb(k.map(x=>F(x)),base);if(c.every(x=>Math.abs(x.n)<=8)&&c.some(x=>!x.z))row=c}
      if(!row){fail=true;break}rows.push(row);
    }
    if(fail)continue;
    for(let i=rows.length-1;i>0;i--){const j=rnd(0,i);[rows[i],rows[j]]=[rows[j],rows[i]]}
    if(planMax(elimPlan(rows,n,{down:true,norm:false}))<=12){A=rows;break}
  }
  const m=A.length,n=A[0].length,Ab0=A.map(r=>[...r,F(0)]),R=rref(Ab0,n),sol0=sysSolution(R,n);
  const dimIm=R.rank,dimKer=n-dimIm;
  const imBasis=R.piv.map(j=>A.map(r=>r[j]));
  const kerBasis=sol0.free.map(f=>{
    const raw=Array.from({length:n},(_,j)=>sol0.forms[j].c[f]);
    const L=raw.reduce((a,x)=>lcmN(a,x.d),1);
    let w=raw.map(x=>x.mul(F(L)));
    const g=w.reduce((a,x)=>gcd(a,x.n),0)||1;
    return w.map(x=>F(x.n/g));
  });
  const body=givenH([['A',A]]);
  const sec=$t('Jądro i obraz macierzy','Kernel and image of a matrix');
  const pivCols=R.piv.map(j=>j+1).join(', ');
  const imTxt=`{ ${imBasis.map(vecH).join(', ')} }`;
  const kerTxt=kerBasis.length?`{ ${kerBasis.map(vecH).join(', ')} }`:'{ <b>0</b> }';
  const sol=()=>{
    const rA=R.A.map(r=>r.slice(0,n));
    return $t(`<p>Macierz <i>A</i> ma wymiar ${m}×${n}, więc zadaje przekształcenie ℝ<sup>${n}</sup> → ℝ<sup>${m}</sup>. Sprowadzamy <i>A</i> do postaci schodkowej / RREF:</p>`,
      `<p>The matrix <i>A</i> is ${m}×${n}, so it defines a map ℝ<sup>${n}</sup> → ℝ<sup>${m}</sup>. We reduce <i>A</i> to echelon / RREF form:</p>`)
      +rankHtml(A)
      +`<div class="line">RREF(<i>A</i>) = ${M.html(rA)}</div>`
      +$t(`<ul class="rules"><li><b>Obraz (im <i>A</i>):</b> wymiar to rząd macierzy: <b>dim im <i>A</i> = rz <i>A</i> = ${dimIm}</b>. Bazę im <i>A</i> tworzą kolumny bazowe (nr ${pivCols}) z oryginalnej macierzy <i>A</i>: ${imTxt}.</li><li><b>Jądro (ker <i>A</i>):</b> wymiar to liczba zmiennych swobodnych układu <i>Ax</i> = 0: <b>dim ker <i>A</i> = <i>n</i> − rz <i>A</i> = ${n} − ${dimIm} = ${dimKer}</b>.${kerBasis.length?` Przykładowa baza ker <i>A</i>: ${kerTxt}.`:` Jądro jest trywialne: ker <i>A</i> = ${kerTxt}.`}</li><li><b>Twierdzenie o rzędzie:</b> dim im <i>A</i> + dim ker <i>A</i> = ${dimIm} + ${dimKer} = ${n}.</li></ul>`,
        `<ul class="rules"><li><b>Image (im <i>A</i>):</b> its dimension is the rank: <b>dim im <i>A</i> = rank <i>A</i> = ${dimIm}</b>. A basis of im <i>A</i> consists of the pivot columns (#${pivCols}) of the original matrix <i>A</i>: ${imTxt}.</li><li><b>Kernel (ker <i>A</i>):</b> its dimension is the number of free variables of <i>Ax</i> = 0: <b>dim ker <i>A</i> = <i>n</i> − rank <i>A</i> = ${n} − ${dimIm} = ${dimKer}</b>.${kerBasis.length?` Sample basis of ker <i>A</i>: ${kerTxt}.`:` The kernel is trivial: ker <i>A</i> = ${kerTxt}.`}</li><li><b>Rank–nullity check:</b> dim im <i>A</i> + dim ker <i>A</i> = ${dimIm} + ${dimKer} = ${n}.</li></ul>`)
      +`<div class="line res">dim im <i>A</i> = <b>${dimIm}</b>, &nbsp; dim ker <i>A</i> = <b>${dimKer}</b></div>`;
  };
  const fr=()=>{
    const g=gaussFrames(A,n,{mode:'rref',lab:'<i>A</i>',sec});
    const colsHl=Object.fromEntries(R.piv.map(j=>[j,'res']));
    g.frames.push({sec,t:$t(`dim im A = ${dimIm}, dim ker A = ${dimKer}`,`dim im A = ${dimIm}, dim ker A = ${dimKer}`),
      x:$t(`W RREF mamy ${dimIm} ${pl(dimIm,'kolumnę bazową','kolumny bazowe','kolumn bazowych')} (zielone, nr ${pivCols}), więc dim im <i>A</i> = ${dimIm}. Z twierdzenia o rzędzie dim ker <i>A</i> = ${n} − ${dimIm} = ${dimKer}.`,`In RREF there ${dimIm===1?'is':'are'} ${dimIm} pivot ${dimIm===1?'column':'columns'} (green, #${pivCols}), so dim im <i>A</i> = ${dimIm}. By rank–nullity, dim ker <i>A</i> = ${n} − ${dimIm} = ${dimKer}.`),
      B:[bd(g.A,{bar:n,lab:'RREF(<i>A</i>)',hl:{cols:colsHl}})],
      C:[{h:`dim im <i>A</i> = ${$t('rz','rank')} <i>A</i> = <b>${dimIm}</b> &nbsp; (${$t('baza','basis')}: ${imTxt})`,full:true},
        {h:`dim ker <i>A</i> = ${n} − ${dimIm} = <b>${dimKer}</b> &nbsp; (${$t('baza','basis')}: ${kerTxt})`,full:true}],
      U:[{t:.4,line:0},{t:1.4,line:1}]});
    return g.frames;
  };
  return {q:$t('Wyznacz wymiary obrazu i jądra macierzy <i>A</i>','Find the dimensions of the image and kernel of the matrix <i>A</i>'),
    body,ans:{kind:'vec',v:[F(dimIm),F(dimKer)],labs:['dim im <i>A</i>','dim ker <i>A</i>']},get sol(){return sol()},fr,
    hint:$t(`Policz rząd macierzy <i>A</i> metodą Gaussa: dim im <i>A</i> = rz <i>A</i>, a z twierdzenia o rzędzie dim ker <i>A</i> = ${n} − rz <i>A</i> (liczba kolumn minus rząd).`,`Compute rank <i>A</i> by Gaussian elimination: dim im <i>A</i> = rank <i>A</i>, and by rank–nullity dim ker <i>A</i> = ${n} − rank <i>A</i> (columns minus rank).`)};
}

function vecGsTopic(){
  let v1,v2,d12,d11,k,proj,u2;
  for(;;){
    const dim=Math.random()<.25?2:3;
    v1=Array.from({length:dim},()=>F(rnd(-2,2)));
    if(v1.filter(x=>!x.z).length<2)continue;
    d11=vDot(v1,v1);if(d11.n>9)continue;
    v2=Array.from({length:dim},()=>F(rich(-4,4)));
    if(vRank([v1,v2])<2)continue;
    d12=vDot(v2,v1);if(d12.z)continue;
    k=d12.div(d11);if(k.d>2||Math.abs(k.n)>4)continue;
    proj=v1.map(x=>x.mul(k));
    u2=v2.map((x,i)=>x.sub(proj[i]));
    if(u2.every(x=>x.d<=2&&Math.abs(x.n)<=9)&&u2.some(x=>!x.z))break;
  }
  const body=vecGivenH([[vLab('v',1),v1],[vLab('v',2),v2]]);
  const sec=$t('Ortogonalizacja Grama–Schmidta','Gram–Schmidt orthogonalization');
  const dot12Expr=v2.map((x,i)=>`${fmt(x)}·${fmt(v1[i])}`).join(' + ');
  const dot11Expr=v1.map(x=>`${fmt(x)}<sup>2</sup>`).join(' + ');
  const chkExpr=v1.map((x,i)=>`${fmt(x)}·${fmt(u2[i])}`).join(' + ');
  const sol=$t(`<p>Przyjmujemy <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub> = ${vecH(v1)}. Od wektora <i>v</i><sub>2</sub> odejmujemy jego rzut ortogonalny na <i>u</i><sub>1</sub>:</p>`,
    `<p>Set <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub> = ${vecH(v1)}. Subtract from <i>v</i><sub>2</sub> its orthogonal projection onto <i>u</i><sub>1</sub>:</p>`)
    +`<div class="line"><i>u</i><sub>2</sub> = <i>v</i><sub>2</sub> − <span class="fr"><span>⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩</span><span>⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩</span></span> · <i>u</i><sub>1</sub></div>`
    +`<div class="line">⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩ = ${dot12Expr} = <b>${d12.html()}</b></div>`
    +`<div class="line">⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩ = ${dot11Expr} = <b>${d11.html()}</b></div>`
    +`<div class="line"><i>k</i> = <span class="fr"><span>${d12.html()}</span><span>${d11.html()}</span></span> = <b>${k.html()}</b> &nbsp;⇒&nbsp; ${fmt(k)} · ${vecH(v1)} = ${vecH(proj)}</div>`
    +`<div class="line res"><i>u</i><sub>2</sub> = ${vecH(v2)} − ${vecH(proj)} = <b>${vecH(u2)}</b></div>`
    +`<p class="mute">${$t('Sprawdzenie ortogonalności:','Orthogonality check:')} ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = ${chkExpr} = 0.</p>`;
  const fr=()=>[
    {sec,t:$t('Wzór Grama–Schmidta','Gram–Schmidt formula'),
      x:$t('Pierwszy wektor bazy ortogonalnej to <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub>. Drugi powstaje przez odjęcie od <i>v</i><sub>2</sub> składowej równoległej do <i>u</i><sub>1</sub>.','The first orthogonal vector is <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub>. The second comes from subtracting the component of <i>v</i><sub>2</sub> parallel to <i>u</i><sub>1</sub>.'),
      S:body+`<div class="eq"><i>u</i><sub>2</sub> = <i>v</i><sub>2</sub> − <span class="fr"><span>⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩</span><span>⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩</span></span> · <i>u</i><sub>1</sub></div>`},
    {sec,t:$t('Liczymy iloczyny skalarne i współczynnik <i>k</i>','Computing the dot products and coefficient <i>k</i>'),
      x:$t('Liczymy licznik ⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩ oraz mianownik ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩ = ‖<i>u</i><sub>1</sub>‖<sup>2</sup>.','Compute the numerator ⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩ and the denominator ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩ = ‖<i>u</i><sub>1</sub>‖<sup>2</sup>.'),
      C:[{h:`⟨<i>v</i><sub>2</sub>, <i>u</i><sub>1</sub>⟩ = ${dot12Expr} = <b>${d12.html()}</b>`,full:true},
        {h:`⟨<i>u</i><sub>1</sub>, <i>u</i><sub>1</sub>⟩ = ${dot11Expr} = <b>${d11.html()}</b>`,full:true},
        {h:`<i>k</i> = ${d12.html()} : ${d11.html()} = <b>${k.html()}</b>`,full:true}],
      U:[{t:.4,line:0},{t:1.3,line:1},{t:2.2,line:2}]},
    {sec,t:$t('Odejmujemy rzut od <i>v</i><sub>2</sub>','Subtracting the projection from <i>v</i><sub>2</sub>'),
      x:$t('Mnożymy <i>u</i><sub>1</sub> przez <i>k</i> i odejmujemy od <i>v</i><sub>2</sub> po współrzędnych. Na koniec sprawdzamy, czy ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = 0.','Multiply <i>u</i><sub>1</sub> by <i>k</i> and subtract from <i>v</i><sub>2</sub> coordinate by coordinate. Finally check that ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = 0.'),
      C:[{h:`<i>k</i> · <i>u</i><sub>1</sub> = ${fmt(k)} · ${vecH(v1)} = ${vecH(proj)}`,full:true},
        {h:`<i>u</i><sub>2</sub> = ${vecH(v2)} − ${vecH(proj)} = <b>${vecH(u2)}</b>`,full:true},
        {h:`${$t('Sprawdzenie:','Check:')} ⟨<i>u</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = ${chkExpr} = <b>0</b>`,full:true}],
      U:[{t:.4,line:0},{t:1.3,line:1},{t:2.2,line:2}]}
  ];
  return {q:$t('Wyznacz drugi wektor ortogonalny <i>u</i><sub>2</sub> metodą Grama–Schmidta (dla <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub>)','Find the second orthogonal vector <i>u</i><sub>2</sub> using Gram–Schmidt (with <i>u</i><sub>1</sub> = <i>v</i><sub>1</sub>)'),
    body,ans:{kind:'vec',v:u2,lab:'<i>u</i><sub>2</sub>',tuple:true},sol,fr,
    hint:$t('Skorzystaj ze wzoru <i>u</i><sub>2</sub> = <i>v</i><sub>2</sub> − (⟨<i>v</i><sub>2</sub>, <i>v</i><sub>1</sub>⟩ / ⟨<i>v</i><sub>1</sub>, <i>v</i><sub>1</sub>⟩) · <i>v</i><sub>1</sub>. Na końcu sprawdź, że ⟨<i>v</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = 0.','Use the formula <i>u</i><sub>2</sub> = <i>v</i><sub>2</sub> − (⟨<i>v</i><sub>2</sub>, <i>v</i><sub>1</sub>⟩ / ⟨<i>v</i><sub>1</sub>, <i>v</i><sub>1</sub>⟩) · <i>v</i><sub>1</sub>. At the end verify ⟨<i>v</i><sub>1</sub>, <i>u</i><sub>2</sub>⟩ = 0.')};
}

function genEig2(){
  for(;;){
    let l1=rnd(-5,5),l2=rnd(-5,5);
    if(l1===l2)continue;
    if(l1>l2)[l1,l2]=[l2,l1];
    const P=unimod2(),Pi=M.inv(P);
    if(!Pi||P[0][0].z||P[1][0].z)continue;
    const D=M.ints([[l1,0],[0,l2]]),A=M.mul(M.mul(P,D),Pi);
    if(A[0][1].z||A[1][0].z)continue;
    if(A.flat().every(x=>x.d===1&&Math.abs(x.n)<=10)){
      const normV=c=>{const g=gcd(c[0].n,c[1].n)||1;let w=c.map(x=>F(x.n/g));if(w[0].n<0)w=w.map(x=>x.neg());return w};
      const v1=normV([P[0][0],P[1][0]]),v2=[P[0][1],P[1][1]];
      if(!v2[0].z&&!v2[1].z&&Math.random()<.5)return {A,l1:F(l1),l2:F(l2),lam:F(l2),v:normV(v2)};
      return {A,l1:F(l1),l2:F(l2),lam:F(l1),v:v1};
    }
  }
}
const diagLam=a=>a.z?'−<i>λ</i>':`${a.html()} − <i>λ</i>`;
const quadLam=(b,c)=>{
  let s='<i>λ</i><sup>2</sup>';
  if(!b.z)s+=(b.n<0?' − ':' + ')+(b.abs().one?'':b.abs().html())+'<i>λ</i>';
  if(!c.z)s+=(c.n<0?' − ':' + ')+c.abs().html();
  return s;
};
function vecEigTopic(){
  const {A,l1,l2}=genEig2();
  const tr=A[0][0].add(A[1][1]),dt=detF(A),b=tr.neg(),delta=tr.mul(tr).sub(F(4).mul(dt)),sq=l2.sub(l1);
  const Mlam=[[diagLam(A[0][0]),A[0][1].html()],[A[1][0].html(),diagLam(A[1][1])]];
  const body=givenH([['A',A]]);
  const sec=$t('Wartości własne 2×2','Eigenvalues 2×2');
  const poly=quadLam(b,dt);
  const sol=$t('<p>Wartości własne to pierwiastki wielomianu charakterystycznego det(<i>A</i> − <i>λI</i>) = 0:</p>','<p>Eigenvalues are the roots of the characteristic polynomial det(<i>A</i> − <i>λI</i>) = 0:</p>')
    +`<div class="line">det(<i>A</i> − <i>λI</i>) = ${matH(Mlam,{det:true})} = (${diagLam(A[0][0])})(${diagLam(A[1][1])}) − ${fmt(A[0][1])}·${fmt(A[1][0])} = 0</div>`
    +`<div class="line">${poly} = 0 &nbsp; <span class="mute">(tr <i>A</i> = ${tr.html()}, det <i>A</i> = ${dt.html()})</span></div>`
    +`<div class="line">Δ = (${b.html()})<sup>2</sup> − 4·1·${fmt(dt)} = ${delta.html()}, &nbsp; √Δ = ${sq.html()}</div>`
    +`<div class="line res"><i>λ</i><sub>1</sub> = <span class="fr"><span>${tr.html()} − ${sq.html()}</span><span>2</span></span> = <b>${l1.html()}</b>, &nbsp; <i>λ</i><sub>2</sub> = <span class="fr"><span>${tr.html()} + ${sq.html()}</span><span>2</span></span> = <b>${l2.html()}</b></div>`
    +`<p class="mute">${$t('Szybkie sprawdzenie:','Quick check:')} <i>λ</i><sub>1</sub> + <i>λ</i><sub>2</sub> = ${l1.add(l2).html()} = tr <i>A</i>, &nbsp; <i>λ</i><sub>1</sub>·<i>λ</i><sub>2</sub> = ${l1.mul(l2).html()} = det <i>A</i>.</p>`;
  const fr=()=>[
    {sec,t:$t('Równanie charakterystyczne det(<i>A</i> − <i>λI</i>) = 0','Characteristic equation det(<i>A</i> − <i>λI</i>) = 0'),
      x:$t('Odejmujemy <i>λ</i> od przekątnej macierzy <i>A</i> i przyrównujemy wyznacznik do zera.','Subtract <i>λ</i> from the diagonal of <i>A</i> and set the determinant to zero.'),
      B:[bd(A,{lab:'<i>A</i>'}),bd(Mlam,{det:true,lab:'det(<i>A</i> − <i>λI</i>)'})],J:['→']},
    {sec,t:$t('Wielomian charakterystyczny','Characteristic polynomial'),
      x:$t('Rozwijamy wyznacznik 2×2. Dla macierzy 2×2 zawsze wychodzi <i>λ</i><sup>2</sup> − (tr <i>A</i>)<i>λ</i> + det <i>A</i> = 0.','Expand the 2×2 determinant. For a 2×2 matrix this always gives <i>λ</i><sup>2</sup> − (tr <i>A</i>)<i>λ</i> + det <i>A</i> = 0.'),
      C:[{h:`(${diagLam(A[0][0])})(${diagLam(A[1][1])}) − ${fmt(A[0][1])}·${fmt(A[1][0])} = 0`,full:true},
        {h:`<b>${poly} = 0</b>`,full:true}],
      U:[{t:.4,line:0},{t:1.4,line:1}]},
    {sec,t:$t('Rozwiązujemy równanie kwadratowe','Solving the quadratic equation'),
      x:$t('Liczymy deltę i dwa pierwiastki. Na końcu warto sprawdzić wzory Viète’a: suma równa śladowi, iloczyn równy wyznacznikowi.','Compute the discriminant and both roots. Finally check Vieta’s formulas: sum equals trace, product equals determinant.'),
      C:[{h:`Δ = ${delta.html()}, &nbsp; √Δ = ${sq.html()}`,full:true},
        {h:`<i>λ</i><sub>1</sub> = <b>${l1.html()}</b>, &nbsp; <i>λ</i><sub>2</sub> = <b>${l2.html()}</b>`,full:true},
        {h:`${$t('Sprawdzenie:','Check:')} ${l1.html()} + ${fmt(l2)} = ${tr.html()} = tr <i>A</i>, &nbsp; ${fmt(l1)}·${fmt(l2)} = ${dt.html()} = det <i>A</i>`,full:true}],
      U:[{t:.4,line:0},{t:1.3,line:1},{t:2.2,line:2}]}
  ];
  return {q:$t('Wyznacz wartości własne macierzy <i>A</i>','Find the eigenvalues of the matrix <i>A</i>'),
    body,ans:{kind:'vec',v:[l1,l2],labs:['<i>λ</i><sub>1</sub>','<i>λ</i><sub>2</sub>'],unordered:true},sol,fr,
    hint:$t('Ułóż i rozwiąż równanie det(<i>A</i> − <i>λI</i>) = 0 (dla 2×2 to <i>λ</i><sup>2</sup> − (tr <i>A</i>)<i>λ</i> + det <i>A</i> = 0).','Set up and solve det(<i>A</i> − <i>λI</i>) = 0 (for 2×2 it is <i>λ</i><sup>2</sup> − (tr <i>A</i>)<i>λ</i> + det <i>A</i> = 0).')};
}

function vecEigVecTopic(){
  const {A,lam,v}=genEig2();
  const B=[[A[0][0].sub(lam),A[0][1]],[A[1][0],A[1][1].sub(lam)]];
  const Ab=B.map(r=>[...r,F(0)]),names=['v1','v2'];
  const Av=[A[0][0].mul(v[0]).add(A[0][1].mul(v[1])),A[1][0].mul(v[0]).add(A[1][1].mul(v[1]))];
  const body=givenH([['A',A]])+`<div class="eq"><i>λ</i> = ${lam.html()}</div>`;
  const sec=$t('Wektor własny 2×2','Eigenvector 2×2');
  const sol=()=>{
    const g=gaussSys(Ab,names);
    return $t(`<p>Wektor własny <i>v</i> ≠ <b>0</b> dla <i>λ</i> = ${lam.html()} spełnia równanie (<i>A</i> − <i>λI</i>)<i>v</i> = 0. Liczymy macierz <i>A</i> − <i>λI</i>:</p>`,
      `<p>An eigenvector <i>v</i> ≠ <b>0</b> for <i>λ</i> = ${lam.html()} satisfies (<i>A</i> − <i>λI</i>)<i>v</i> = 0. Compute <i>A</i> − <i>λI</i>:</p>`)
      +`<div class="line"><i>A</i> − ${fmt(lam)}<i>I</i> = ${M.html(B)}</div>`
      +g.html
      +$t(`<p>Wybieramy dowolną niezerową wartość parametru (np. taką, żeby uniknąć ułamków):</p>`,`<p>Choose any nonzero value of the free parameter (e.g. to avoid fractions):</p>`)
      +`<div class="line res"><i>v</i> = <b>${vecH(v)}</b> <span class="mute">${$t('(albo dowolna niezerowa wielokrotność <i>t</i>·<i>v</i>)','(or any nonzero multiple <i>t</i>·<i>v</i>)')}</span></div>`
      +`<p class="mute">${$t('Sprawdzenie:','Check:')} <i>Av</i> = ${vecH(Av)} = ${fmt(lam)}·${vecH(v)} = <i>λv</i>.</p>`;
  };
  const fr=()=>{
    const out=[{sec,t:$t(`Obliczamy macierz A − λI dla λ = ${lam.html()}`,`Computing A − λI for λ = ${lam.html()}`),
      x:$t(`Odejmujemy <i>λ</i> = ${lam.html()} od elementów na przekątnej macierzy <i>A</i>. Rozwiązujemy układ jednorodny (<i>A</i> − <i>λI</i>)<i>v</i> = 0.`,`Subtract <i>λ</i> = ${lam.html()} from the diagonal entries of <i>A</i>, then solve the homogeneous system (<i>A</i> − <i>λI</i>)<i>v</i> = 0.`),
      B:[bd(A,{lab:'<i>A</i>'}),bd(B,{lab:`<i>A</i> − ${fmt(lam)}<i>I</i>`})],J:['→']}];
    out.push(...sysGaussFrames(Ab,names,sec,true));
    out.push({sec,t:$t(`Przykładowy wektor własny: v = ${vecH(v)}`,`Sample eigenvector: v = ${vecH(v)}`),
      x:$t('Każda niezerowa wielokrotność wektora bazowego jest poprawnym wektorem własnym. Sprawdzamy warunek <i>Av</i> = <i>λv</i>.','Any nonzero multiple of the basis vector is a valid eigenvector. Verify the condition <i>Av</i> = <i>λv</i>.'),
      C:[{h:`<i>v</i> = <b>${vecH(v)}</b>`,full:true},{h:`<i>Av</i> = ${vecH(Av)} = ${fmt(lam)}·${vecH(v)} = <i>λv</i>`,full:true}],
      U:[{t:.4,line:0},{t:1.4,line:1}]});
    return out;
  };
  return {q:$t(`Wyznacz dowolny niezerowy wektor własny dla <i>λ</i> = ${lam.html()}`,`Find any nonzero eigenvector for <i>λ</i> = ${lam.html()}`),
    body,ans:{kind:'vec',v,lab:'<i>v</i>',tuple:true,collinear:true},get sol(){return sol()},fr,
    hint:$t(`Odejmij <i>λ</i> = ${lam.html()} od przekątnej macierzy <i>A</i>, rozwiąż (<i>A</i> − <i>λI</i>)<i>v</i> = 0 i podstaw dowolną niezerową liczbę za parametr.`,`Subtract <i>λ</i> = ${lam.html()} from the diagonal of <i>A</i>, solve (<i>A</i> − <i>λI</i>)<i>v</i> = 0, and substitute any nonzero number for the parameter.`)};
}
