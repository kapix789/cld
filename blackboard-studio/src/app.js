/* Blackboard Studio — UI controller. No network requests, frameworks, or build dependencies. */
(()=>{
'use strict';
const E=BlackboardEngine, M=BlackboardMapArt, $=id=>document.getElementById(id), clone=o=>JSON.parse(JSON.stringify(o));
let s=E.settings(), source=null, sourceURL='', sourceName='', result=null, renderWorker=null, auxiliaryWorker=null, renderTimer=null, renderRevision=0, sourceRevision=0;
let view='result', grid=false, split=50, zoom='fit', boardIndex=0, history=[clone(s)], historyIndex=0, category='all', toastTimer, auxiliaryJob='';
let mapSlices=[], retouches=[], retouchRevision=0, healedCanvas=null, healedKey='';
let eraseMode=false, eraseTool='rect', brushRadius=14, activeDraw=null;
const workerURL=URL.createObjectURL(new Blob([$('engine-source').textContent,'\n',$('mapart-source').textContent,'\n',$('search-source').textContent,'\n',$('worker-source').textContent],{type:'text/javascript'}));
const inkKeys=['panel','softink','animeink','manga','lineart','bold','solid','canny','xdog','sauvola','wolf','hybrid','darkart','bradley','adaptive','threshold'];
const ditherKeys=['floyd','atkinson','jjn','stucki','sierra','ordered','bayer8','ign','bluenoise'];
const sliderSpecs=[
 ['gamma','Gamma',50,200,100,'toneControls'],['threshold','Tone threshold',0,255,128,'toneControls'],['contrast','Contrast',0,50,0,'toneControls'],['sharpness','Sharpness',0,10,0,'toneControls'],['extra','Edge sensitivity',1,10,3,'toneControls'],['lineWeight','Line weight',-3,3,0,'toneControls'],
 ['denoise','Denoise radius',0,4,0,'cleanupControls'],['localContrast','Local contrast',0,100,0,'cleanupControls'],['whiteProtect','Bright protection',0,100,0,'cleanupControls'],['minComponent','Remove islands below',0,32,0,'cleanupControls'],['gapRadius','Bridge gaps',0,2,0,'cleanupControls'],['holeFill','Fill holes up to',0,32,0,'cleanupControls'],
 ['mixRatio','Blend toward B',0,100,50,'mixControls'],['mixThresholdB','B threshold',0,255,128,'mixControls'],['mixExtraB','B edge sensitivity',1,10,5,'mixControls'],
 ['cropZoom','Crop zoom',100,300,100,'cropControls'],['cropX','Horizontal focus',0,100,50,'cropControls'],['cropY','Vertical focus',0,100,50,'cropControls'],
 ['mapDitherStrength','Dither strength',0,100,100,'mapTuneControls'],['mapLineBoost','Contour boost',0,100,0,'mapTuneControls']
];
const isMap=()=>s.mode==='mapart';
const isGrayMap=()=>isMap()&&s.mapShading==='grayscale';
const tileSize=()=>isMap()?128:16;
const outputSize=()=>isMap()?{w:s.mapsWide*128,h:s.mapsHigh*128}:{w:s.boardsWide*16,h:s.boardsHigh*16};
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);}
function status(message){$('status').textContent=message;}
function processingKey(cfg=s){const {renderMode,exportMode,planName,ratioLocked,quality,wallFacing,...rest}=cfg;return JSON.stringify(rest)+'|r'+retouchRevision;}
function isCurrent(){return !!result&&result.key===processingKey()&&result.sourceRevision===sourceRevision&&!renderWorker&&!renderTimer;}
function updateRetouchUI(){
 $('eraseToggle').disabled=!source;
 $('eraseToggle').classList.toggle('active',eraseMode);
 $('eraseToggle').setAttribute('aria-pressed',eraseMode);
 $('retouchBar').hidden=!eraseMode||!source;
 $('stage').classList.toggle('erasing',eraseMode&&!!source);
 $('brushSizeField').hidden=eraseTool!=='brush';
 $('brushSizeValue').textContent=String(brushRadius);
 $('retouchHint').textContent=eraseTool==='rect'?'Drag a box over text or watermark to erase it':'Paint over text or watermark to erase it';
 $('retouchUndo').disabled=!retouches.length;
 $('retouchClear').disabled=!retouches.length;
 $('retouchCount').hidden=!retouches.length;
 $('retouchCount').textContent=`${retouches.length} erased`;
 document.querySelectorAll('[data-erase-tool]').forEach(btn=>{const on=btn.dataset.eraseTool===eraseTool;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',on);});
}
function updateActions(){
 const ready=isCurrent(), mapMode=isMap(), grayMap=isGrayMap();
 for(const id of ['downloadPlan','downloadPNG','copyPlan'])$(id).disabled=!ready||mapMode;
 for(const id of ['copyMapBG2','downloadMapBG2','downloadLitematic','downloadNBT','copyMaterials','copyLiveMaterials','downloadMapPNG'])$(id).disabled=!ready||!mapMode;
 for(const id of ['saveProject','autoFit','mapAutoFit','optimize1x1'])$(id).disabled=!source;
 for(const id of ['gallery','optimize','megaCompare'])$(id).disabled=!source||grayMap;
 $('undo').disabled=historyIndex===0;$('redo').disabled=historyIndex>=history.length-1;
 updateRetouchUI();
}
function remember(){queueDraft();if(JSON.stringify(s)!==JSON.stringify(history[historyIndex])){history=history.slice(0,historyIndex+1);history.push(clone(s));if(history.length>80)history.shift();historyIndex=history.length-1;}updateActions();}
function historyMove(delta){const target=historyIndex+delta;if(target<0||target>=history.length)return;stopAuxiliary();s=clone(history[target]);historyIndex=target;sync();queueDraft();scheduleRender();}
function slider(id,label,min,max,value,parent){
 const wrap=document.createElement('div');wrap.className='slider-control';wrap.innerHTML=`<div class="slider-label"><label for="${id}"></label><output for="${id}" id="${id}Value"></output></div><input type="range" id="${id}" min="${min}" max="${max}" step="1" value="${value}"><div class="slider-extents"><span>${min}</span><span>${max}</span></div>`;
 wrap.querySelector('label').textContent=label;$(parent).appendChild(wrap);return $(id);
}
function displayValue(id,value){if(id==='gamma')return (value/100).toFixed(2);if(['contrast','localContrast','whiteProtect','mixRatio','cropZoom','cropX','cropY','mapDitherStrength','mapLineBoost'].includes(id))return value+'%';if(['gapRadius','holeFill','minComponent','lineWeight','denoise'].includes(id))return value+' px';return String(value);}
for(const [id,label,min,max,value,parent] of sliderSpecs){
 const el=slider(id,label,min,max,value,parent);
 el.addEventListener('input',()=>{s[id]=+el.value;$(id+'Value').textContent=displayValue(id,s[id]);stopAuxiliary();scheduleRender();});
 el.addEventListener('change',remember);
}
for(let i=0;i<3;i++){
 const el=slider('lab'+i,'Style parameter',0,100,50,'labControls');
 el.addEventListener('input',()=>{s.labVals[s.preset][i]=+el.value;$('lab'+i+'Value').textContent=el.value;stopAuxiliary();scheduleRender();});el.addEventListener('change',remember);
}
for(const [key,p] of Object.entries(E.PRESETS)){
 const btn=document.createElement('button');btn.className='preset-button';btn.dataset.preset=key;btn.setAttribute('aria-pressed','false');
 const name=document.createElement('strong'),desc=document.createElement('small');name.textContent=p.name;desc.textContent=p.desc;btn.append(name,desc);btn.onclick=()=>choosePreset(key);$('presets').append(btn);
 const opt=document.createElement('option');opt.value=key;opt.textContent=p.name;$('mixPreset').append(opt);
}
function choosePreset(key){stopAuxiliary();s.preset=key;remember();sync();scheduleRender();}
function setMode(next){
 if(s.mode===next)return;
 stopAuxiliary();s.mode=next;
 if(next==='mapart'){
  if(s.fitMode==='contain')s.fitMode='cover';
  if(source){
   const ratio=source.naturalWidth/source.naturalHeight;
   if(s.mapsWide===1&&s.mapsHigh===1&&(ratio>1.4||ratio<0.7)){
    s.mapsWide=ratio>=1?Math.min(4,Math.max(1,Math.round(ratio))):1;
    s.mapsHigh=ratio<1?Math.min(4,Math.max(1,Math.round(1/ratio))):1;
   }
  }
 }
 if(!isMap()&&view==='height')view='result';
 remember();sync();scheduleRender();
}
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>setMode(btn.dataset.mode));
function sync(){
 const mapMode=isMap(), grayMap=isGrayMap();
 for(const [id] of sliderSpecs){$(id).value=s[id];$(id+'Value').textContent=displayValue(id,s[id]);}
 for(const id of ['boardsWide','boardsHigh','mapsWide','mapsHigh','mapLayout','mapShading','mapPalette','mapDither','mapMaxHeight','mapSupport','wallFacing','fitMode','quality','mixPreset','mixMethod','renderMode','exportMode','planName'])$(id).value=s[id];
 for(const id of ['invert','smoothing','detailboost','mixOn','flipOutput','mapAutoLevels'])$(id).checked=s[id];
 for(const id of ['ratioLocked','mapRatioLocked']){$(id).classList.toggle('active',s.ratioLocked);$(id).setAttribute('aria-pressed',s.ratioLocked);}
 document.querySelectorAll('[data-mode]').forEach(btn=>{const on=btn.dataset.mode===s.mode;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',on);});
 $('boardDims').hidden=mapMode;$('mapDims').hidden=!mapMode;
 $('cropBox').hidden=s.fitMode!=='cover';
 $('buildHeading').textContent=mapMode?'Build your map art':'Build your wall';
 $('tileSpec').textContent=mapMode?'128 PX / MAP':'16 PX / BOARD';
 $('mapMaxHeightField').hidden=s.mapLayout!=='staircase';
 $('mapDitherField').hidden=!grayMap;
 $('grayscaleStyleNote').hidden=!grayMap;
 $('styleControlsWrap').classList.toggle('dimmed',grayMap);
 $('liveMaterialsDetails').hidden=!mapMode;
 $('mapTuneSection').hidden=!grayMap;
 $('mapDitherStrength').disabled=s.mapDither==='none';
 $('mapDitherStrength').closest('.slider-control').classList.toggle('disabled',s.mapDither==='none');
 $('labSection').hidden=grayMap;$('mixDetails').hidden=grayMap;
 $('workspaceEyebrow').textContent=mapMode?'LIVE PREVIEW · MAP ART (128×128)':'LIVE PREVIEW · BLACKBOARD';
 $('renderMode').hidden=mapMode;
 const heightBtn=document.querySelector('[data-view="height"]');
 heightBtn.hidden=!(mapMode&&s.mapLayout==='staircase');
 if(view==='height'&&heightBtn.hidden){view='result';document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view==='result');b.setAttribute('aria-pressed',b.dataset.view==='result');});}
 $('blackboardExports').hidden=mapMode;$('mapExports').hidden=!mapMode;
 $('exportSubtitle').textContent=mapMode?'Flat or 3D staircased map art for Building Gadgets 2, Litematica, or Vanilla.':'Your image, one board at a time.';
 $('metricTilesLabel').textContent=mapMode?'MAPS TO BUILD':'BOARDS TO BUILD';
 $('metricFillLabel').textContent=mapMode?'BUILD HEIGHT':'INK COVERAGE';
 if(grayMap){
  const pal=M.PALETTES[s.mapPalette]||M.PALETTES.concrete;
  const tones=pal.blocks.length*(s.mapLayout==='staircase'?3:1);
  $('activeName').textContent='Monochrome Grayscale';
  $('activeDescription').textContent=`${tones} ${s.mapLayout==='staircase'?'staircased':'flat'} shades · ${pal.name}`;
 }else{
  const p=E.PRESETS[s.preset];$('activeName').textContent=p.name;$('activeDescription').textContent=p.desc;
  p.lab.forEach((cfg,i)=>{const el=$('lab'+i);el.min=cfg.min;el.max=cfg.max;el.step=cfg.step;el.value=s.labVals[s.preset][i];el.disabled=cfg.label==='Unused';el.closest('.slider-control').hidden=el.disabled;document.querySelector(`label[for="lab${i}"]`).textContent=cfg.label;$('lab'+i+'Value').textContent=el.value;const bounds=el.parentElement.querySelectorAll('.slider-extents span');bounds[0].textContent=cfg.min;bounds[1].textContent=cfg.max;});
 }
 // Avoid presenting controls that have no effect for the active style/mode.
 const toneRelevant=!grayMap&&['solid','hybrid'].includes(s.preset);$('threshold').closest('.slider-control').hidden=!toneRelevant;
 const extraRelevant=!grayMap&&['panel','softink','animeink','manga','lineart','xdog','darkart','woodcut'].includes(s.preset);$('extra').closest('.slider-control').hidden=!extraRelevant;
 $('lineWeight').closest('.slider-control').hidden=grayMap;
 for(const cid of ['minComponent','gapRadius','holeFill'])$(cid).closest('.slider-control').hidden=grayMap;
 $('mixRatio').disabled=!s.mixOn||s.mixMethod!=='spatial';$('mixThresholdB').disabled=!s.mixOn;$('mixExtraB').disabled=!s.mixOn;
 document.querySelectorAll('[data-preset]').forEach(el=>{el.classList.toggle('active',el.dataset.preset===s.preset);el.setAttribute('aria-pressed',el.dataset.preset===s.preset);});
 updateWall();updateActions();
}
function updateWall(){
 if(isMap()){
  const w=s.mapsWide*128,h=s.mapsHigh*128,n=s.mapsWide*s.mapsHigh;
  $('wallPixels').textContent=`${w} × ${h} blocks`;$('wallBoards').textContent=`${n.toLocaleString()} map${n===1?'':'s'}`;
  $('metricSize').innerHTML=`${w} × ${h} <small>px</small>`;$('metricBoards').innerHTML=`${n.toLocaleString()} <small>map${n===1?'':'s'}</small>`;
  const large=w*h>2000000;$('reach').classList.toggle('warning',large||s.mapPalette==='carpet'&&s.mapSupport==='none');
  if(s.mapPalette==='carpet'&&s.mapSupport==='none')$('reach').textContent='Carpets require solid blocks underneath; pick a support block above if building in air.';
  else if(s.mapLayout==='staircase')$('reach').textContent=`Valley staircase capped at ${s.mapMaxHeight} blocks tall (includes 1-row north edge).`;
  else $('reach').textContent='Flat 1-layer map art (includes 1-row north edge). Fast to paste with Building Gadgets 2.';
  if(large)$('reach').textContent+=' Large renders can take longer; Cancel stays available.';
  return;
 }
 const w=s.boardsWide*16,h=s.boardsHigh*16,n=s.boardsWide*s.boardsHigh;
 $('wallPixels').textContent=`${w} × ${h} pixels`;$('wallBoards').textContent=`${n.toLocaleString()} boards`;
 $('metricSize').innerHTML=`${w} × ${h} <small>px</small>`;$('metricBoards').innerHTML=`${n.toLocaleString()} <small>boards</small>`;
 const large=Math.max(s.boardsWide,s.boardsHigh)>128;$('reach').classList.toggle('warning',large);$('reach').textContent=large?'Exceeds the original ±64-block span. Large walls may need repositioning.':'Within the original ±64-block span.';
 if(w*h>2000000)$('reach').textContent+=' Large renders can take longer; Cancel stays available.';
}
function filterPresets(){let count=0;const query=$('presetSearch').value.toLowerCase().trim();document.querySelectorAll('[data-preset]').forEach(el=>{const key=el.dataset.preset,group=inkKeys.includes(key)?'ink':ditherKeys.includes(key)?'dither':'texture';el.hidden=!(category==='all'||category===group)||!`${E.PRESETS[key].name} ${E.PRESETS[key].desc}`.toLowerCase().includes(query);if(!el.hidden)count++;});$('noStyles').hidden=count>0;}
$('presetSearch').oninput=filterPresets;
document.querySelectorAll('[data-category]').forEach(btn=>btn.onclick=()=>{category=btn.dataset.category;document.querySelectorAll('[data-category]').forEach(b=>{b.classList.toggle('active',b===btn);b.setAttribute('aria-pressed',b===btn);});filterPresets();});
function setDimensions(key,value){
 const mapMode=key.startsWith('maps'), maxVal=mapMode?25:200;
 const curW=mapMode?s.mapsWide:s.boardsWide, curH=mapMode?s.mapsHigh:s.boardsHigh;
 const ratio=source?source.naturalWidth/source.naturalHeight:curW/curH;
 s[key]=Math.max(1,Math.min(maxVal,Math.round(Number(value)||1)));
 if(s.ratioLocked){
  const isW=key.endsWith('Wide'), other=mapMode?(isW?'mapsHigh':'mapsWide'):(isW?'boardsHigh':'boardsWide');
  s[other]=Math.max(1,Math.min(maxVal,Math.round(isW?s[key]/ratio:s[key]*ratio)));
 }
 stopAuxiliary();sync();remember();scheduleRender();
}
for(const key of ['boardsWide','boardsHigh','mapsWide','mapsHigh'])$(key).onchange=e=>setDimensions(key,e.target.value);
for(const id of ['ratioLocked','mapRatioLocked'])$(id).onclick=()=>{s.ratioLocked=!s.ratioLocked;remember();sync();};
$('autoFit').onclick=()=>{if(!source)return;const ratio=source.naturalWidth/source.naturalHeight;let w=s.quality*Math.sqrt(ratio),h=s.quality/Math.sqrt(ratio);const scale=Math.min(1,200/w,200/h);s.boardsWide=Math.max(1,Math.round(w*scale));s.boardsHigh=Math.max(1,Math.round(h*scale));stopAuxiliary();remember();sync();scheduleRender();toast(`Wall set to ${s.boardsWide} × ${s.boardsHigh} boards.`);};
$('mapAutoFit').onclick=()=>{if(!source)return;const target=+$('mapPresetSize').value||1,ratio=source.naturalWidth/source.naturalHeight;let w=target*Math.sqrt(ratio),h=target/Math.sqrt(ratio);const scale=Math.min(1,25/w,25/h);s.mapsWide=Math.max(1,Math.round(w*scale));s.mapsHigh=Math.max(1,Math.round(h*scale));stopAuxiliary();remember();sync();scheduleRender();toast(`Map grid set to ${s.mapsWide} × ${s.mapsHigh} maps (${s.mapsWide*128} × ${s.mapsHigh*128} blocks).`);};
$('optimize1x1').onclick=()=>{
 if(!source)return;
 stopAuxiliary();
 s.mode='mapart';s.mapsWide=1;s.mapsHigh=1;s.fitMode='cover';s.mapLayout='staircase';s.mapMaxHeight=6;s.mapShading='grayscale';s.mapPalette='grayscale6';s.mapDither='floyd';s.mapDitherStrength=65;s.mapAutoLevels=true;s.mapLineBoost=35;s.localContrast=20;s.sharpness=2;s.mapSupport='none';
 remember();sync();scheduleRender();
 toast('Optimized for a crisp 1×1 map (18 B&W shades, 1 BG2 paste). Adjust Crop framing on the left to position your subject.');
};
$('resetCrop').onclick=()=>{s.cropZoom=100;s.cropX=50;s.cropY=50;stopAuxiliary();remember();sync();scheduleRender();};
for(const id of ['fitMode','mixPreset','mixMethod','mapLayout','mapShading','mapDither','mapSupport'])$(id).onchange=e=>{s[id]=e.target.value;stopAuxiliary();remember();sync();scheduleRender();};
$('mapMaxHeight').onchange=e=>{s.mapMaxHeight=+e.target.value;stopAuxiliary();remember();sync();scheduleRender();};
$('mapPalette').onchange=e=>{s.mapPalette=e.target.value;if(s.mapPalette==='carpet'&&s.mapSupport==='none'){s.mapSupport='cobblestone';toast('Enabled Cobblestone support under carpets (you can change or disable it below).');}stopAuxiliary();remember();sync();scheduleRender();};
$('wallFacing').onchange=e=>{s.wallFacing=e.target.value;remember();};
$('quality').onchange=e=>{s.quality=+e.target.value;remember();};
for(const id of ['invert','smoothing','detailboost','mixOn','flipOutput','mapAutoLevels'])$(id).onchange=e=>{s[id]=e.target.checked;stopAuxiliary();remember();sync();scheduleRender();};
$('renderMode').onchange=e=>{s.renderMode=e.target.value;remember();drawPreview();};
$('exportMode').onchange=e=>{s.exportMode=e.target.value;remember();};
$('planName').onchange=e=>{s.planName=e.target.value;remember();};
$('resetStyle').onclick=()=>{s.labVals[s.preset]=E.PRESETS[s.preset].lab.map(c=>c.def);stopAuxiliary();remember();sync();scheduleRender();};
$('resetAll').onclick=()=>{const keep={mode:s.mode,boardsWide:s.boardsWide,boardsHigh:s.boardsHigh,mapsWide:s.mapsWide,mapsHigh:s.mapsHigh,mapLayout:s.mapLayout,mapShading:s.mapShading,mapPalette:s.mapPalette,mapDither:s.mapDither,mapMaxHeight:s.mapMaxHeight,mapSupport:s.mapSupport,wallFacing:s.wallFacing,fitMode:s.fitMode,ratioLocked:s.ratioLocked,quality:s.quality,planName:s.planName};s=E.settings(keep);stopAuxiliary();remember();sync();scheduleRender();toast('Adjustments reset. Undo is available.');};
$('undo').onclick=()=>historyMove(-1);$('redo').onclick=()=>historyMove(1);
function openTab(name){const tuning=name==='tune';$('tunePanel').hidden=!tuning;$('exportPanel').hidden=tuning;for(const id of ['tune','export']){$(id+'Tab').classList.toggle('active',id===name);$(id+'Tab').setAttribute('aria-selected',id===name);$(id+'Tab').tabIndex=id===name?0:-1;}}
$('tuneTab').onclick=()=>openTab('tune');$('exportTab').onclick=()=>openTab('export');
for(const id of ['tuneTab','exportTab'])$(id).onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const next=id==='tuneTab'?'export':'tune';openTab(next);$(next+'Tab').focus();}};
function stopRender(){clearTimeout(renderTimer);renderTimer=null;if(renderWorker){renderWorker.terminate();renderWorker=null;}renderRevision++;updateActions();}
function stopAuxiliary(){
 const wasSearch=auxiliaryJob==='search';
 if(auxiliaryWorker){auxiliaryWorker.terminate();auxiliaryWorker=null;auxiliaryJob='';$('galleryProgress').hidden=true;}
 if(wasSearch){setSearchRunning(false);$('searchStatus').textContent='Search stopped. Your current settings are unchanged.';$('searchProgress').hidden=true;}
 setBusy();
}
function setBusy(message){const active=!!renderWorker||(!!auxiliaryWorker&&auxiliaryJob!=='search');$('busy').hidden=!active;if(message)$('busyText').textContent=message;}
function scheduleRender(){stopRender();if(!source)return;status('Changes pending…');renderTimer=setTimeout(()=>{renderTimer=null;startRender();},100);updateActions();}
function sanitizeRetouches(list){
 if(!Array.isArray(list))return [];
 const out=[];
 for(const item of list.slice(0,200)){
  if(!item||typeof item!=='object')continue;
  if(item.type==='rect'&&[item.x,item.y,item.w,item.h].every(Number.isFinite)&&item.w>0&&item.h>0){
   out.push({type:'rect',x:item.x,y:item.y,w:item.w,h:item.h});
  }else if(item.type==='stroke'&&Number.isFinite(item.r)&&item.r>0&&Array.isArray(item.pts)&&item.pts.length){
   const pts=item.pts.filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])).slice(0,2000).map(p=>[p[0],p[1]]);
   if(pts.length)out.push({type:'stroke',r:Math.min(2000,item.r),pts});
  }
 }
 return out;
}
function sourceTransform(w,h){
 const iw=source.naturalWidth,ih=source.naturalHeight;
 if(s.fitMode==='stretch')return {ox:0,oy:0,sx:w/iw,sy:h/ih,dw:w,dh:h};
 if(s.fitMode==='cover'){const sc=Math.max(w/iw,h/ih)*(s.cropZoom/100),dw=iw*sc,dh=ih*sc;return {ox:(w-dw)*(s.cropX/100),oy:(h-dh)*(s.cropY/100),sx:sc,sy:sc,dw,dh};}
 const sc=Math.min(w/iw,h/ih),dw=iw*sc,dh=ih*sc;return {ox:(w-dw)/2,oy:(h-dh)/2,sx:sc,sy:sc,dw,dh};
}
function getDrawSource(){
 if(!source||!retouches.length)return source;
 const key=`${sourceRevision}:${retouchRevision}`;
 if(healedCanvas&&healedKey===key)return healedCanvas;
 const iw=source.naturalWidth,ih=source.naturalHeight;
 if(!healedCanvas)healedCanvas=document.createElement('canvas');
 healedCanvas.width=iw;healedCanvas.height=ih;
 const ctx=healedCanvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(source,0,0,iw,ih);
 const pad=24, groups=[];
 for(const op of retouches){
  let x0=iw,y0=ih,x1=-1,y1=-1;
  if(op.type==='rect'){x0=Math.floor(op.x);y0=Math.floor(op.y);x1=Math.ceil(op.x+op.w)-1;y1=Math.ceil(op.y+op.h)-1;}
  else{const r=Math.ceil(op.r);for(const [px,py] of op.pts){x0=Math.min(x0,Math.floor(px-r));y0=Math.min(y0,Math.floor(py-r));x1=Math.max(x1,Math.ceil(px+r));y1=Math.max(y1,Math.ceil(py+r));}}
  x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(iw-1,x1+pad);y1=Math.min(ih-1,y1+pad);
  if(x1<x0||y1<y0)continue;
  groups.push({x0,y0,x1,y1,ops:[op]});
 }
 // Merge overlapping padded bounding boxes so overlapping strokes heal together cleanly.
 for(let i=0;i<groups.length;i++){
  for(let j=i+1;j<groups.length;j++){
   const a=groups[i],b=groups[j];
   if(a.x0<=b.x1&&a.x1>=b.x0&&a.y0<=b.y1&&a.y1>=b.y0){
    a.x0=Math.min(a.x0,b.x0);a.y0=Math.min(a.y0,b.y0);a.x1=Math.max(a.x1,b.x1);a.y1=Math.max(a.y1,b.y1);
    a.ops.push(...b.ops);groups.splice(j,1);j=i;
   }
  }
 }
 for(const g of groups){
  const bw=g.x1-g.x0+1,bh=g.y1-g.y0+1,mask=new Uint8Array(bw*bh);
  const stamp=(cx,cy,r)=>{
   const r2=r*r,rx0=Math.max(0,Math.floor(cx-r)),rx1=Math.min(bw-1,Math.ceil(cx+r)),ry0=Math.max(0,Math.floor(cy-r)),ry1=Math.min(bh-1,Math.ceil(cy+r));
   for(let y=ry0;y<=ry1;y++){const dy=y-cy,dy2=dy*dy,row=y*bw;for(let x=rx0;x<=rx1;x++){const dx=x-cx;if(dx*dx+dy2<=r2)mask[row+x]=1;}}
  };
  for(const op of g.ops){
   if(op.type==='rect'){
    const rx0=Math.max(0,Math.floor(op.x)-g.x0),ry0=Math.max(0,Math.floor(op.y)-g.y0);
    const rx1=Math.min(bw-1,Math.ceil(op.x+op.w)-1-g.x0),ry1=Math.min(bh-1,Math.ceil(op.y+op.h)-1-g.y0);
    for(let y=ry0;y<=ry1;y++){const row=y*bw;for(let x=rx0;x<=rx1;x++)mask[row+x]=1;}
   }else{
    const r=op.r,pts=op.pts;
    stamp(pts[0][0]-g.x0,pts[0][1]-g.y0,r);
    for(let i=1;i<pts.length;i++){
     const ax=pts[i-1][0]-g.x0,ay=pts[i-1][1]-g.y0,bx=pts[i][0]-g.x0,by=pts[i][1]-g.y0;
     const dist=Math.hypot(bx-ax,by-ay),steps=Math.max(1,Math.ceil(dist/Math.max(1,r*0.35)));
     for(let k=1;k<=steps;k++){const t=k/steps;stamp(ax+(bx-ax)*t,ay+(by-ay)*t,r);}
    }
   }
  }
  const patch=ctx.getImageData(g.x0,g.y0,bw,bh);
  E.inpaintRGBA(patch.data,bw,bh,mask);
  ctx.putImageData(patch,g.x0,g.y0);
 }
 healedKey=key;
 return healedCanvas;
}
function preparedSource(maxSide){
 let {w,h}=outputSize();if(maxSide){const ratio=Math.min(1,maxSide/Math.max(w,h));w=Math.max(1,Math.round(w*ratio));h=Math.max(1,Math.round(h*ratio));}
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=s.smoothing;ctx.imageSmoothingQuality='high';
 const t=sourceTransform(w,h);
 ctx.drawImage(getDrawSource(),t.ox,t.oy,t.dw,t.dh);
 const pixels=ctx.getImageData(0,0,w,h),gray=new Uint8ClampedArray(w*h);for(let i=0;i<w*h;i++)gray[i]=Math.round(pixels.data[i*4]*.299+pixels.data[i*4+1]*.587+pixels.data[i*4+2]*.114);
 return {w,h,gray,pixels};
}
function renderMaterialList(container,m){
 container.replaceChildren();
 for(const item of m.counts){
  const row=document.createElement('div');row.className='material-row';
  const left=document.createElement('span');left.className='material-label';
  const sw=document.createElement('i');sw.className='block-swatch';
  const v=Number.isFinite(item.base)?item.base:140;sw.style.background=`rgb(${v},${v},${v})`;
  const name=document.createElement('strong');name.textContent=item.name;name.title=item.id;
  left.append(sw,name);
  const qty=document.createElement('span');qty.textContent=`${item.count.toLocaleString()} · ${M.formatStacks(item.count)}`;
  row.append(left,qty);container.append(row);
 }
}
function bg2Budget(){
 const v=Number($('bg2Budget')?.value);
 return Number.isFinite(v)&&v>=10000?Math.min(M.BG2_MAX_PACKET_VOLUME,v):M.BG2_MAX_PASTE_VOLUME;
}
function updateMapExportsUI(){
 if(!result||!result.map)return;
 const m=result.map, maxVol=bg2Budget();
 mapSlices=M.bg2Splits(m,maxVol);
 const sel=$('bg2SliceSelect');sel.replaceChildren();
 const fullVol=m.w*m.structureHeight*(m.h+1);
 if(mapSlices.length>1&&fullVol<=M.BG2_MAX_PACKET_VOLUME){
  const fullOpt=document.createElement('option');
  fullOpt.value='all';
  fullOpt.textContent=`Whole build · ${m.w}×${m.structureHeight}×${m.h+1} (${Math.round(fullVol/1000)}k cells)`+(fullVol>maxVol?' · over budget':'');
  sel.append(fullOpt);
 }
 mapSlices.forEach((sl,idx)=>{
  const opt=document.createElement('option');
  opt.value=String(idx);
  opt.textContent=`${sl.label} · ${sl.width}×${sl.height}×${sl.depth} · offset (${sl.offsetX}, ${sl.offsetY}, ${sl.offsetZ})`;
  sel.append(opt);
 });
 if((fullVol>maxVol||fullVol>M.BG2_MAX_PACKET_VOLUME)&&mapSlices.length>0)sel.value='0';
 updateSliceHint();
 renderMaterialList($('mapMaterialList'),m);
 renderMaterialList($('liveMaterialList'),m);
 $('liveMaterialsTotal').textContent=`${m.totalBlocks.toLocaleString()} blocks`;
}
function selectedSlice(){
 const v=$('bg2SliceSelect').value;
 if(v==='all'||!mapSlices.length)return null;
 return mapSlices[Number(v)]||null;
}
function updateSliceHint(){
 if(!result||!result.map)return;
 const m=result.map, sl=selectedSlice(), maxVol=bg2Budget(), sel=$('bg2SliceSelect');
 const idx=sel.selectedIndex, totalOpts=sel.options.length;
 $('bg2PrevSlice').disabled=idx<=0;
 $('bg2NextSlice').disabled=idx<0||idx>=totalOpts-1;
 if(!sl){
  const vol=m.w*m.structureHeight*(m.h+1), jsonKB=Math.ceil(vol*2/1024);
  $('bg2SliceHint').classList.toggle('warning',vol>maxVol);
  $('bg2SliceHint').textContent=`Whole build: ${m.w}×${m.structureHeight}×${m.h+1} · ${m.totalBlocks.toLocaleString()} blocks · ${vol.toLocaleString()} cells (~${jsonKB} KB JSON).`+(vol>maxVol?' Over selected section limit — pick a section above if paste fails.':'');
 }else{
  const jsonKB=Math.ceil(sl.volume*2/1024);
  $('bg2SliceHint').classList.toggle('warning',sl.volume>M.BG2_MAX_PACKET_VOLUME);
  $('bg2SliceHint').textContent=`${sl.label} (${mapSlices.length} section${mapSlices.length===1?'':'s'} total): ${sl.width}×${sl.height}×${sl.depth} · ${(sl.blocksCount||0).toLocaleString()} blocks · ${sl.volume.toLocaleString()} cells (~${jsonKB} KB JSON). Auto-aligned to your anchor at X:${sl.offsetX}, Y:${sl.offsetY}, Z:${sl.offsetZ}.`;
 }
}
$('bg2SliceSelect').onchange=updateSliceHint;
$('bg2Budget').onchange=updateMapExportsUI;
$('bg2PrevSlice').onclick=()=>{const sel=$('bg2SliceSelect');if(sel.selectedIndex>0){sel.selectedIndex--;updateSliceHint();}};
$('bg2NextSlice').onclick=()=>{const sel=$('bg2SliceSelect');if(sel.selectedIndex<sel.options.length-1){sel.selectedIndex++;updateSliceHint();}};
function startRender(){
 if(!source)return;const id=++renderRevision,key=processingKey(),mapMode=isMap();let input;
 try{input=preparedSource();renderWorker=new Worker(workerURL);}catch(err){toast('Unable to start rendering: '+err.message);status('Rendering unavailable.');renderWorker=null;setBusy();updateActions();return;}
 updateActions();setBusy(mapMode?'Building map art…':'Rendering…');status('Rendering in the background…');
 const onError=message=>{if(id!==renderRevision)return;renderWorker?.terminate();renderWorker=null;setBusy();status('Render failed. Change a setting to retry.');toast(message);updateActions();};
 renderWorker.onerror=e=>onError(e.message||'The rendering worker failed.');
 renderWorker.onmessage=({data})=>{if(id!==renderRevision)return;if(data.type==='error'){onError(data.message);return;}
  if(data.type==='render'){
   result={...data,mode:'blackboard',source:input.pixels,key,sourceRevision,settings:clone(s)};renderWorker.terminate();renderWorker=null;$('emptyState').hidden=true;$('canvasHolder').hidden=false;drawPreview();
   const drawPixels=data.mask.reduce((n,v)=>n+v,0),fill=drawPixels/data.mask.length*100;$('buildEffort').textContent=`${drawPixels.toLocaleString()} draw pixels · ${s.boardsWide*s.boardsHigh} boards · native ${data.w} × ${data.h}`;$('metricFill').innerHTML=`${fill.toFixed(1)} <small>%</small>`;$('metricTime').innerHTML=`${Math.round(data.elapsed).toLocaleString()} <small>ms</small>`;
   status(`${E.PRESETS[s.preset].name} · ${data.w} × ${data.h} · ready`);setBusy();updateActions();
  }else if(data.type==='renderMap'){
   result={...data,mode:'mapart',source:input.pixels,key,sourceRevision,settings:clone(s)};renderWorker.terminate();renderWorker=null;$('emptyState').hidden=true;$('canvasHolder').hidden=false;drawPreview();
   const m=data.map;$('buildEffort').textContent=`${m.totalBlocks.toLocaleString()} blocks · ${m.w}×${m.structureHeight}×${m.h+1} (incl. north row) · ${m.layout==='staircase'?'3D valley staircase':'flat 2D'}`;
   $('metricFill').innerHTML=`${m.structureHeight} <small>block${m.structureHeight===1?'':'s'}</small>`;
   $('metricTime').innerHTML=`${Math.round(data.elapsed).toLocaleString()} <small>ms</small>`;
   updateMapExportsUI();
   status(`Map Art (${m.layout}) · ${data.w} × ${data.h} · ready`);setBusy();updateActions();
  }
 };
 renderWorker.postMessage({id,type:mapMode?'renderMap':'render',gray:input.gray,w:input.w,h:input.h,settings:clone(s)},[input.gray.buffer]);
}
$('cancelRender').onclick=()=>{stopRender();stopAuxiliary();setBusy();if(result){s=clone(result.settings);remember();sync();drawPreview();status('Cancelled. Restored the last completed render.');}else{status('Cancelled. Adjust a control to render again.');}updateActions();toast('Processing cancelled.');};
function drawPreview(){
 if(!result)return;const {w,h}=result,c=$('preview');c.width=w;c.height=h;const ctx=c.getContext('2d');
 if(view==='source')ctx.putImageData(result.source,0,0);
 else if(result.mode==='mapart'){
  const buf=view==='height'?result.map.heightRgba:result.map.rgba;
  ctx.putImageData(new ImageData(buf,w,h),0,0);
  if(view==='compare'){const cut=Math.floor(w*split/100);if(cut)ctx.putImageData(result.source,0,0,0,0,cut,h);if(cut>0&&cut<w){ctx.fillStyle='#c1c9e8';ctx.fillRect(cut,0,1,h);}}
 }else{
  ctx.putImageData(new ImageData(E.rgba(result.mask,w,h,s.renderMode),w,h),0,0);
  if(view==='compare'){const cut=Math.floor(w*split/100);if(cut)ctx.putImageData(result.source,0,0,0,0,cut,h);if(cut>0&&cut<w){ctx.fillStyle='#c1c9e8';ctx.fillRect(cut,0,1,h);}}
 }
 if(grid){
  const step=result.mode==='mapart'?128:16;
  ctx.strokeStyle=result.mode==='mapart'?'rgba(130,175,255,.7)':(s.renderMode==='mask'?'rgba(59,110,68,.65)':'rgba(210,216,239,.5)');
  ctx.lineWidth=result.mode==='mapart'?1:.5;ctx.beginPath();
  for(let x=step;x<w;x+=step){ctx.moveTo(x+.25,0);ctx.lineTo(x+.25,h);}
  for(let y=step;y<h;y+=step){ctx.moveTo(0,y+.25);ctx.lineTo(w,y+.25);}
  ctx.stroke();
 }
 if(activeDraw){
  ctx.save();
  if(activeDraw.type==='rect'){
   const rx=Math.min(activeDraw.x0,activeDraw.x1),ry=Math.min(activeDraw.y0,activeDraw.y1);
   const rw=Math.abs(activeDraw.x1-activeDraw.x0)+1,rh=Math.abs(activeDraw.y1-activeDraw.y0)+1;
   ctx.fillStyle='rgba(255, 86, 86, 0.34)';ctx.fillRect(rx,ry,rw,rh);
   ctx.strokeStyle='rgba(255, 160, 160, 0.95)';ctx.lineWidth=Math.max(1,Math.min(w,h)/220);ctx.setLineDash([4,3]);ctx.strokeRect(rx+.5,ry+.5,Math.max(1,rw-1),Math.max(1,rh-1));
  }else if(activeDraw.pts.length){
   ctx.strokeStyle='rgba(255, 86, 86, 0.48)';ctx.fillStyle='rgba(255, 86, 86, 0.48)';
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=activeDraw.r*2;
   if(activeDraw.pts.length===1){ctx.beginPath();ctx.arc(activeDraw.pts[0][0],activeDraw.pts[0][1],activeDraw.r,0,Math.PI*2);ctx.fill();}
   else{ctx.beginPath();ctx.moveTo(activeDraw.pts[0][0],activeDraw.pts[0][1]);for(let i=1;i<activeDraw.pts.length;i++)ctx.lineTo(activeDraw.pts[i][0],activeDraw.pts[i][1]);ctx.stroke();}
  }
  ctx.restore();
 }
 applyZoom();
}
function applyZoom(){
 if(!result)return;
 const stage=$('stage'),padding=innerWidth<=700?32:48;
 const fit=BlackboardViewport.scale(result.w,result.h,stage.clientWidth-padding-1,stage.clientHeight-padding-1,zoom,window.devicePixelRatio||1);
 const canvas=$('preview');canvas.style.width=fit.width+'px';canvas.style.height=fit.height+'px';canvas.style.imageRendering=fit.pixelated?'pixelated':'auto';
 $('zoom').value=String(zoom);$('zoomReadout').textContent=(fit.scale*100).toFixed(fit.scale<1?1:0)+'%';
 const pannable=fit.width+padding>stage.clientWidth+2||fit.height+padding>stage.clientHeight+2;
 stage.classList.toggle('pannable',pannable);
}
new ResizeObserver(()=>applyZoom()).observe($('stage'));
$('zoom').onchange=e=>{zoom=e.target.value;$('stage').scrollTop=0;$('stage').scrollLeft=0;applyZoom();};
function nudgeZoom(delta){const values=['fit','pixels','1','2','4','8'];zoom=values[Math.max(0,Math.min(values.length-1,values.indexOf(String(zoom))+delta))];applyZoom();}
$('zoomOut').onclick=()=>nudgeZoom(-1);$('zoomIn').onclick=()=>nudgeZoom(1);
// Ctrl/Cmd + wheel zoom on preview stage.
$('stage').addEventListener('wheel',e=>{if(!result||!(e.ctrlKey||e.metaKey))return;e.preventDefault();nudgeZoom(e.deltaY<0?1:-1);},{passive:false});
// Click-and-drag panning when zoomed past viewport (distinguishes drag from click).
let dragPan=null, suppressPreviewClick=false;
$('stage').addEventListener('pointerdown',e=>{
 if(eraseMode||!result||e.button!==0||!$('stage').classList.contains('pannable'))return;
 dragPan={x:e.clientX,y:e.clientY,sl:$('stage').scrollLeft,st:$('stage').scrollTop,moved:false};
});
function toggleEraseMode(force){
 if(!source)return;
 eraseMode=typeof force==='boolean'?force:!eraseMode;
 activeDraw=null;updateRetouchUI();drawPreview();
 if(eraseMode)status(eraseTool==='rect'?'Erase mode: drag a box over text or watermark.':'Erase mode: paint over text or watermark.');
}
function undoRetouch(){
 if(!retouches.length)return;
 retouches.pop();retouchRevision++;healedKey='';updateRetouchUI();queueDraft();stopAuxiliary();scheduleRender();toast('Undid last erased area.');
}
function clearRetouches(){
 if(!retouches.length)return;
 retouches=[];retouchRevision++;healedKey='';updateRetouchUI();queueDraft();stopAuxiliary();scheduleRender();toast('Cleared all erased areas.');
}
$('eraseToggle').onclick=()=>toggleEraseMode();
$('retouchDone').onclick=()=>toggleEraseMode(false);
$('retouchUndo').onclick=undoRetouch;
$('retouchClear').onclick=clearRetouches;
$('brushSize').oninput=e=>{brushRadius=Math.max(4,Math.min(48,+e.target.value||14));updateRetouchUI();};
document.querySelectorAll('[data-erase-tool]').forEach(btn=>btn.onclick=()=>{eraseTool=btn.dataset.eraseTool;activeDraw=null;updateRetouchUI();});
function commitEraseDraw(){
 if(!activeDraw||!result||!source){activeDraw=null;return;}
 const a=activeDraw;activeDraw=null;
 const t=sourceTransform(result.w,result.h),iw=source.naturalWidth,ih=source.naturalHeight;
 const toSrc=(px,py)=>[Math.max(0,Math.min(iw,(px-t.ox)/t.sx)),Math.max(0,Math.min(ih,(py-t.oy)/t.sy))];
 let added=false;
 if(a.type==='rect'){
  if(Math.abs(a.x1-a.x0)>=1||Math.abs(a.y1-a.y0)>=1){
   const [sx0,sy0]=toSrc(Math.min(a.x0,a.x1),Math.min(a.y0,a.y1));
   const [sx1,sy1]=toSrc(Math.max(a.x0,a.x1)+1,Math.max(a.y0,a.y1)+1);
   if(sx1-sx0>=1&&sy1-sy0>=1){retouches.push({type:'rect',x:sx0,y:sy0,w:sx1-sx0,h:sy1-sy0});added=true;}
  }
 }else if(a.pts.length){
  const pts=a.pts.map(([px,py])=>toSrc(px,py));
  const sr=Math.max(1,a.r/Math.max(0.01,Math.min(t.sx,t.sy)));
  retouches.push({type:'stroke',r:sr,pts});added=true;
 }
 suppressPreviewClick=true;
 if(added){retouchRevision++;healedKey='';updateRetouchUI();queueDraft();stopAuxiliary();scheduleRender();status('Erasing text / watermark…');}
 else drawPreview();
}
function startEraseDraw(e){
 if(!eraseMode||!result||e.button!==0)return;
 e.preventDefault();e.stopPropagation();
 $('preview').setPointerCapture?.(e.pointerId);
 const {x,y}=pixelPosition(e);
 activeDraw=eraseTool==='rect'?{type:'rect',x0:x,y0:y,x1:x,y1:y}:{type:'brush',r:brushRadius,pts:[[x,y]]};
 drawPreview();
}
$('preview').addEventListener('pointerdown',startEraseDraw);
$('stage').addEventListener('pointerdown',e=>{if(eraseMode&&e.target!==$('preview')&&!e.target.closest('#busy'))startEraseDraw(e);});
window.addEventListener('pointermove',e=>{
 if(activeDraw&&result){
  const {x,y}=pixelPosition(e);
  if(activeDraw.type==='rect'){activeDraw.x1=x;activeDraw.y1=y;}
  else{const last=activeDraw.pts[activeDraw.pts.length-1];if(Math.hypot(x-last[0],y-last[1])>=1)activeDraw.pts.push([x,y]);}
  drawPreview();return;
 }
 if(!dragPan)return;
 const dx=e.clientX-dragPan.x,dy=e.clientY-dragPan.y;
 if(!dragPan.moved&&Math.hypot(dx,dy)>4){dragPan.moved=true;$('stage').classList.add('panning');}
 if(dragPan.moved){$('stage').scrollLeft=dragPan.sl-dx;$('stage').scrollTop=dragPan.st-dy;}
});
window.addEventListener('pointerup',()=>{
 if(activeDraw){commitEraseDraw();return;}
 if(!dragPan)return;if(dragPan.moved)suppressPreviewClick=true;$('stage').classList.remove('panning');dragPan=null;
});
window.addEventListener('pointercancel',()=>{if(activeDraw){activeDraw=null;drawPreview();}});
function toggleGrid(){grid=!grid;$('grid').classList.toggle('active',grid);$('grid').setAttribute('aria-pressed',grid);drawPreview();}
$('grid').onclick=toggleGrid;
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{view=btn.dataset.view;document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',btn===b);b.setAttribute('aria-pressed',btn===b);});$('compareBar').hidden=view!=='compare';drawPreview();});
$('compareSplit').oninput=e=>{split=+e.target.value;drawPreview();};
function pixelPosition(e){
 const rect=$('preview').getBoundingClientRect();
 const x=rect.width?Math.floor((e.clientX-rect.left)*result.w/rect.width):0;
 const y=rect.height?Math.floor((e.clientY-rect.top)*result.h/rect.height):0;
 return {x:Math.max(0,Math.min(result.w-1,x)),y:Math.max(0,Math.min(result.h-1,y))};
}
$('preview').onpointermove=e=>{
 if(!result)return;const {x,y}=pixelPosition(e);
 if(eraseMode){$('coordinates').textContent=`erase ${eraseTool==='rect'?'box':'brush'} · ${x}, ${y}`;return;}
 if(result.mode==='mapart'){
  const m=result.map,i=y*m.w+x,pal=M.PALETTES[m.paletteKey]||M.PALETTES.concrete,blk=pal.blocks[m.blocks[i]];
  $('coordinates').textContent=`block ${x}, ${y} · Y=${m.heights[i]} · map ${Math.floor(x/128)}, ${Math.floor(y/128)} · ${blk.name}`;
 }else $('coordinates').textContent=`px ${x}, ${y} · board ${Math.floor(x/16)}, ${Math.floor(y/16)}`;
};
$('preview').onpointerleave=()=>$('coordinates').textContent=eraseMode?'Drag over text or watermark to erase it':(isMap()?'Click any map to inspect':'Click any board to inspect');

// Upgraded Tile/Board Inspector: crisp pixel grid + hover coords + 2D arrow navigation.
function inspectBoard(){
 if(!result)return;
 const step=result.mode==='mapart'?128:16, columns=Math.floor(result.w/step), rowsCount=Math.floor(result.h/step), total=columns*rowsCount;
 boardIndex=Math.max(0,Math.min(total-1,boardIndex));
 const bx=boardIndex%columns, by=Math.floor(boardIndex/columns);
 const c=$('boardCanvas'), ctx=c.getContext('2d');
 if(result.mode==='mapart'){
  const m=result.map, pal=M.PALETTES[m.paletteKey]||M.PALETTES.concrete, scale=2;
  c.width=128*scale;c.height=128*scale;
  const tile=document.createElement('canvas');tile.width=128;tile.height=128;
  const srcBuf=view==='height'?m.heightRgba:m.rgba, tileRGBA=new Uint8ClampedArray(128*128*4);
  const blockCounts=new Int32Array(pal.blocks.length);let minY=Infinity,maxY=-Infinity;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const si=(by*128+y)*m.w+(bx*128+x), di=(y*128+x)*4;
   tileRGBA[di]=srcBuf[si*4];tileRGBA[di+1]=srcBuf[si*4+1];tileRGBA[di+2]=srcBuf[si*4+2];tileRGBA[di+3]=255;
   blockCounts[m.blocks[si]]++;
   if(m.heights[si]<minY)minY=m.heights[si];if(m.heights[si]>maxY)maxY=m.heights[si];
  }
  tile.getContext('2d').putImageData(new ImageData(tileRGBA,128,128),0,0);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(tile,0,0,c.width,c.height);
  // Subtle 16x16 chunk lines.
  ctx.strokeStyle='rgba(150,185,255,.22)';ctx.lineWidth=1;ctx.beginPath();
  for(let k=16;k<128;k+=16){ctx.moveTo(k*scale+.5,0);ctx.lineTo(k*scale+.5,c.height);ctx.moveTo(0,k*scale+.5);ctx.lineTo(c.width,k*scale+.5);}
  ctx.stroke();
  const breakdown=pal.blocks.map((b,i)=>blockCounts[i]?`${b.name}: ${blockCounts[i].toLocaleString()}`:null).filter(Boolean).join(' · ');
  $('boardEyebrow').textContent='MAP TILE · 128 × 128 BLOCKS';
  $('boardTitle').textContent=`Map ${bx}, ${by}`;
  $('boardHover').textContent='Hover blocks for (x, z), Y height, and block type. Arrow keys navigate maps.';
  $('boardInfo').textContent=`Row ${by+1}, column ${bx+1} · Y range ${minY}–${maxY} (${maxY-minY+1} tall)\n${breakdown}`;
  $('nextInkBoard').hidden=true;$('copyInspectedMap').hidden=false;
 }else{
  const scale=20;c.width=16*scale;c.height=16*scale;
  const mask=new Uint8Array(256);let count=0;
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const v=result.mask[(by*16+y)*result.w+bx*16+x];mask[y*16+x]=v;count+=v;}
  const ink=s.renderMode==='chalk'?'#e5e8cf':'#000000', paper=s.renderMode==='chalk'?'#1d2723':'#ffffff';
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){ctx.fillStyle=mask[y*16+x]?ink:paper;ctx.fillRect(x*scale,y*scale,scale,scale);}
  // Crisp 1px pixel grid + 4x4 quadrant guides for easy manual Minecraft drawing.
  ctx.strokeStyle=s.renderMode==='chalk'?'rgba(255,255,255,.16)':'rgba(0,0,0,.16)';ctx.lineWidth=1;ctx.beginPath();
  for(let k=1;k<16;k++){if(k%4===0)continue;ctx.moveTo(k*scale+.5,0);ctx.lineTo(k*scale+.5,c.height);ctx.moveTo(0,k*scale+.5);ctx.lineTo(c.width,k*scale+.5);}
  ctx.stroke();
  ctx.strokeStyle=s.renderMode==='chalk'?'rgba(182,194,237,.45)':'rgba(40,90,60,.45)';ctx.lineWidth=1;ctx.beginPath();
  for(let k=4;k<16;k+=4){ctx.moveTo(k*scale+.5,0);ctx.lineTo(k*scale+.5,c.height);ctx.moveTo(0,k*scale+.5);ctx.lineTo(c.width,k*scale+.5);}
  ctx.stroke();
  $('boardEyebrow').textContent='THE SMALL DETAILS · 16 × 16';
  $('boardTitle').textContent=`Board ${bx}, ${by}`;
  $('boardHover').textContent='Hover pixels for (x, y). Arrow keys navigate boards.';
  $('boardInfo').textContent=`${count} / 256 draw pixels · row ${by+1}, column ${bx+1}. Coordinates start at the top-left.`;
  $('nextInkBoard').hidden=false;$('copyInspectedMap').hidden=true;
 }
 $('prevBoard').disabled=boardIndex===0;$('nextBoard').disabled=boardIndex===total-1;
 if(!$('boardDialog').open)$('boardDialog').showModal();
}
$('boardCanvas').onpointermove=e=>{
 if(!result)return;
 const rect=$('boardCanvas').getBoundingClientRect(), step=result.mode==='mapart'?128:16;
 const lx=Math.max(0,Math.min(step-1,Math.floor((e.clientX-rect.left)*step/Math.max(1,rect.width))));
 const ly=Math.max(0,Math.min(step-1,Math.floor((e.clientY-rect.top)*step/Math.max(1,rect.height))));
 const columns=Math.floor(result.w/step), bx=boardIndex%columns, by=Math.floor(boardIndex/columns);
 const gx=bx*step+lx, gy=by*step+ly;
 if(result.mode==='mapart'){
  const m=result.map,i=gy*m.w+gx,pal=M.PALETTES[m.paletteKey]||M.PALETTES.concrete;
  $('boardHover').textContent=`local (${lx}, ${ly}) · world (${gx}, ${gy}) · Y=${m.heights[i]} · ${pal.blocks[m.blocks[i]].name}`;
 }else{
  const on=result.mask[gy*result.w+gx];
  $('boardHover').textContent=`pixel (${lx}, ${ly}) · ${on?'Draw (1 = black)':'Leave (0 = white)'}`;
 }
};
$('nextInkBoard').onclick=()=>{
 if(!result||result.mode==='mapart')return;
 const cols=result.w/16, total=cols*result.h/16;
 for(let step=1;step<total;step++){
  const idx=(boardIndex+step)%total, bx=idx%cols, by=Math.floor(idx/cols);
  let hasInk=false;
  for(let y=0;y<16&&!hasInk;y++)for(let x=0;x<16;x++)if(result.mask[(by*16+y)*result.w+bx*16+x]){hasInk=true;break;}
  if(hasInk){boardIndex=idx;inspectBoard();return;}
 }
 toast('No other boards contain ink pixels.');
};
$('copyInspectedMap').onclick=()=>{
 if(!result||result.mode!=='mapart')return;
 const cols=Math.floor(result.w/128), mx=boardIndex%cols, mz=Math.floor(boardIndex/cols);
 const matching=mapSlices.filter(sl=>sl.mx===mx&&sl.mz===mz);
 try{
  if(matching.length>=1){
   const sl=matching[0];
   const extra=matching.length>1?` Open Export tab for Parts 2–${matching.length}.`:'';
   copyCompactJSON(M.buildingGadgets(result.map,s,sl),`Copied ${sl.label} for Building Gadgets 2 (auto-aligned at X:${sl.offsetX}, Y:${sl.offsetY}, Z:${sl.offsetZ}).${extra}`);
  }else{
   const slice={x0:mx*128,z0:mz*128,x1:Math.min(result.w,(mx+1)*128),z1:Math.min(result.h,(mz+1)*128),label:`Map ${mx},${mz}`};
   copyCompactJSON(M.buildingGadgets(result.map,s,slice),`Copied Map ${mx},${mz} for Building Gadgets 2.`);
  }
 }catch(err){toast(err.message);}
};
$('preview').onclick=e=>{
 if(suppressPreviewClick){suppressPreviewClick=false;return;}
 if(eraseMode||!result)return;const {x,y}=pixelPosition(e), step=result.mode==='mapart'?128:16;
 boardIndex=Math.floor(y/step)*Math.floor(result.w/step)+Math.floor(x/step);inspectBoard();
};
$('preview').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();boardIndex=0;inspectBoard();}};
$('prevBoard').onclick=()=>{boardIndex--;inspectBoard();};$('nextBoard').onclick=()=>{boardIndex++;inspectBoard();};
$('boardDialog').addEventListener('keydown',e=>{
 if(!result)return;
 const step=result.mode==='mapart'?128:16, cols=Math.floor(result.w/step), total=cols*Math.floor(result.h/step);
 if(e.key==='ArrowLeft'){e.preventDefault();if(boardIndex>0){boardIndex--;inspectBoard();}}
 else if(e.key==='ArrowRight'){e.preventDefault();if(boardIndex<total-1){boardIndex++;inspectBoard();}}
 else if(e.key==='ArrowUp'){e.preventDefault();if(boardIndex>=cols){boardIndex-=cols;inspectBoard();}}
 else if(e.key==='ArrowDown'){e.preventDefault();if(boardIndex+cols<total){boardIndex+=cols;inspectBoard();}}
});

function readFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read the file.'));reader.readAsDataURL(file);});}
function decode(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{if(img.naturalWidth*img.naturalHeight>32000000)reject(Error('Image is too large. Resize it below 32 megapixels.'));else resolve(img);};img.onerror=()=>reject(Error('This image could not be decoded. Try PNG, JPEG, or WebP.'));img.src=url;});}
let loadingToken=0;
async function installSource(url,name,projectSettings,token=++loadingToken,projectRetouches){
 let image=await decode(url);if(token!==loadingToken)return false;
 if(url.startsWith('data:image/gif;')){
  const frozen=document.createElement('canvas');frozen.width=image.naturalWidth;frozen.height=image.naturalHeight;frozen.getContext('2d').drawImage(image,0,0);url=frozen.toDataURL('image/png');image=await decode(url);if(token!==loadingToken)return false;
 }
 stopRender();stopAuxiliary();source=image;sourceURL=url;sourceName=name.slice(0,150);sourceRevision++;result=null;
 retouches=sanitizeRetouches(projectRetouches);retouchRevision++;healedKey='';activeDraw=null;eraseMode=false;
 if(projectSettings)s=E.settings(projectSettings);else{s=E.settings({...s,planName:name.replace(/\.[^.]+$/,'')||'blackboard-plan'});const ratio=image.naturalWidth/image.naturalHeight;let w=Math.sqrt(40*ratio),h=Math.sqrt(40/ratio),scale=Math.min(1,200/w,200/h);s.boardsWide=Math.max(1,Math.round(w*scale));s.boardsHigh=Math.max(1,Math.round(h*scale));}
 history=[clone(s)];historyIndex=0;$('sourceName').textContent=sourceName;$('sourceMeta').textContent=`${image.naturalWidth.toLocaleString()} × ${image.naturalHeight.toLocaleString()} · change image`;$('sourceThumb').src=url;$('sourceThumb').hidden=false;
 $('canvasHolder').hidden=true;$('emptyState').hidden=true;$('metricFill').textContent='—';$('metricTime').textContent='—';zoom='fit';sync();scheduleRender();queueDraft();return true;
}
async function loadImage(file){
 if(!file)return;const token=++loadingToken;
 try{
  if(file.size>25000000)throw Error('Choose an image smaller than 25 MB.');
  const validMime=/^image\/(png|jpeg|webp|gif|bmp|avif)$/i.test(file.type);
  const validExt=!file.type&&/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name||'');
  if(!validMime&&!validExt)throw Error('Use a PNG, JPEG, WebP, GIF, BMP, or AVIF image.');
  const url=await readFile(file);if(token!==loadingToken)return;await installSource(url,file.name,undefined,token);
  if(file.type==='image/gif'||/\.gif$/i.test(file.name||''))toast('Loaded the first displayed frame of the GIF.');
 }catch(err){toast(err.message);}finally{$('fileInput').value='';}
}
$('fileInput').onchange=e=>loadImage(e.target.files[0]);$('emptyBrowse').onclick=()=>$('fileInput').click();
for(const type of ['dragenter','dragover'])$('dropZone').addEventListener(type,e=>{e.preventDefault();$('dropZone').classList.add('dragover');});
$('dropZone').ondragleave=()=>$('dropZone').classList.remove('dragover');$('dropZone').ondrop=e=>{e.preventDefault();$('dropZone').classList.remove('dragover');loadImage(e.dataTransfer.files[0]);};
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});document.addEventListener('drop',e=>{if(e.target.closest('#dropZone'))return;if(e.dataTransfer.files.length){e.preventDefault();loadImage(e.dataTransfer.files[0]);}});
document.addEventListener('paste',e=>{for(const item of e.clipboardData?.items||[]){if(item.type.startsWith('image/')){e.preventDefault();loadImage(item.getAsFile());break;}}});
function demo(){
 const c=document.createElement('canvas');c.width=1000;c.height=640;const ctx=c.getContext('2d');
 const sky=ctx.createLinearGradient(0,0,0,640);sky.addColorStop(0,'#ece4c9');sky.addColorStop(1,'#9da995');ctx.fillStyle=sky;ctx.fillRect(0,0,1000,640);
 ctx.fillStyle='#fff4d7';ctx.beginPath();ctx.arc(727,166,79,0,Math.PI*2);ctx.fill();
 function mountain(points,color){ctx.beginPath();ctx.moveTo(0,640);for(const [x,y] of points)ctx.lineTo(x,y);ctx.lineTo(1000,640);ctx.closePath();ctx.fillStyle=color;ctx.fill();}
 mountain([[0,340],[144,217],[246,320],[414,125],[607,355],[759,261],[1000,387]],'#788b80');
 mountain([[0,455],[204,327],[290,396],[523,252],[712,443],[875,346],[1000,399]],'#425d54');
 ctx.fillStyle='#dfe0c6';ctx.beginPath();ctx.moveTo(329,228);ctx.lineTo(414,125);ctx.lineTo(490,216);ctx.lineTo(446,196);ctx.lineTo(427,217);ctx.lineTo(403,192);ctx.lineTo(377,232);ctx.lineTo(371,208);ctx.closePath();ctx.fill();
 mountain([[0,514],[200,486],[422,524],[683,465],[1000,521]],'#263e35');
 for(let i=0;i<24;i++){const x=i*47-24,y=470+Math.sin(i*1.8)*36,height=60+(i*31%94);ctx.fillStyle='#172d27';ctx.fillRect(x-2,y,4,height);for(let n=0;n<3;n++){ctx.beginPath();ctx.moveTo(x,y-30+n*height*.22);ctx.lineTo(x-height*.23,y+height*.36+n*height*.22);ctx.lineTo(x+height*.23,y+height*.36+n*height*.22);ctx.closePath();ctx.fill();}}
 ctx.fillStyle='#f0e9ce';ctx.font='500 16px sans-serif';ctx.fillText('THE QUIET OUTSIDE',54,58);ctx.font='12px monospace';ctx.fillText('A BLACKBOARD STUDIO SAMPLE',54,82);
 installSource(c.toDataURL('image/png'),'quiet-outside.png').then(loaded=>{if(!loaded)return;s.preset='floyd';s.boardsWide=24;s.boardsHigh=15;s.mapsWide=2;s.mapsHigh=1;history=[clone(s)];historyIndex=0;sync();scheduleRender();}).catch(e=>toast(e.message));
}
$('demo').onclick=demo;$('emptyDemo').onclick=demo;
function filename(suffix){const name=(s.planName||'blackboard-plan').replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^\.+/,'').slice(0,90)||'blackboard-plan';return name+suffix;}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadJSON(value,name){download(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),name);}
function plan(){if(!isCurrent()||isMap()){toast('Wait for the current render before exporting.');return null;}return E.plan(result.mask,result.w,result.h,s);}
$('downloadPlan').onclick=()=>{const data=plan();if(data)downloadJSON(data,filename('.json'));};
async function copyText(text,message){
 try{if(!navigator.clipboard)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(text);toast(message);}
 catch{const area=document.createElement('textarea');area.value=text;area.style.cssText='position:fixed;left:-10000px;top:0';document.body.append(area);area.select();let copied=false;try{copied=document.execCommand('copy');}catch{}area.remove();toast(copied?message:'Clipboard access is unavailable. Download this file and copy its contents instead.');}
}
function copyJSON(data,message){return copyText(JSON.stringify(data,null,2),message);}
function copyCompactJSON(data,message){return copyText(JSON.stringify(data),message);}
function downloadCompactJSON(value,name){download(new Blob([JSON.stringify(value)],{type:'application/json'}),name);}
$('copyPlan').onclick=()=>{const data=plan();if(data)copyJSON(data,'Drawing plan copied. For Building Gadgets, use Copy wall template.');};
$('downloadPNG').onclick=()=>{if(!isCurrent()||isMap())return;const c=document.createElement('canvas');c.width=result.w;c.height=result.h;const mode=s.exportMode==='auto'?s.renderMode:s.exportMode;c.getContext('2d').putImageData(new ImageData(E.rgba(result.mask,c.width,c.height,mode),c.width,c.height),0,0);c.toBlob(blob=>{if(blob)download(blob,filename('.png'));else toast('PNG export failed.');},'image/png');};
$('downloadWall').onclick=()=>downloadJSON(E.wall(s),filename('-wall.json'));
$('copyWall').onclick=()=>copyJSON(E.wall(s),'Wall template copied. Paste it into the Building Gadgets Template Manager.');

// Map Art exports (Building Gadgets 2 flat/3D, Litematica .litematic, Vanilla .nbt, Material List, PNG).
function mapBG2Data(){
 if(!isCurrent()||!result.map){toast('Wait for the map art render before exporting.');return null;}
 try{return M.buildingGadgets(result.map,s,selectedSlice());}catch(err){toast(err.message);return null;}
}
$('copyMapBG2').onclick=()=>{const data=mapBG2Data();if(!data)return;const sl=selectedSlice();copyCompactJSON(data,sl?`Copied ${sl.label} (auto-aligned to your anchor at X:${sl.offsetX}, Y:${sl.offsetY}, Z:${sl.offsetZ}).`:'Building Gadgets 2 map template copied.');};
$('downloadMapBG2').onclick=()=>{const data=mapBG2Data();if(!data)return;const sl=selectedSlice();downloadCompactJSON(data,filename(sl?`-bg2-${sl.label.toLowerCase().replace(/[^a-z0-9]+/g,'-')}.json`:'-bg2.json'));};
$('downloadLitematic').onclick=async()=>{
 if(!isCurrent()||!result.map)return;
 try{const gz=await M.gzip(M.litematic(result.map,s));download(new Blob([gz],{type:'application/octet-stream'}),filename('.litematic'));toast('Downloaded Litematica schematic (.litematic).');}
 catch(err){toast('Litematica export failed: '+err.message);}
};
$('downloadNBT').onclick=async()=>{
 if(!isCurrent()||!result.map)return;
 try{const gz=await M.gzip(M.nbtStructure(result.map));download(new Blob([gz],{type:'application/octet-stream'}),filename('.nbt'));toast('Downloaded Minecraft structure (.nbt).');}
 catch(err){toast('NBT export failed: '+err.message);}
};
const copyMaterialsList=()=>{if(!isCurrent()||!result.map)return;copyText(M.materialText(result.map,s),'Material list copied to clipboard.');};
$('copyMaterials').onclick=copyMaterialsList;
$('copyLiveMaterials').onclick=copyMaterialsList;
$('downloadMapPNG').onclick=()=>{
 if(!isCurrent()||!result.map)return;
 const c=document.createElement('canvas');c.width=result.w;c.height=result.h;
 const buf=$('mapExportMode').value==='height'?result.map.heightRgba:result.map.rgba;
 c.getContext('2d').putImageData(new ImageData(buf,c.width,c.height),0,0);
 c.toBlob(blob=>{if(blob)download(blob,filename($('mapExportMode').value==='height'?'-heightmap.png':'-map.png'));else toast('PNG export failed.');},'image/png');
};

function saveProject(){if(!source)return;remember();downloadJSON({...projectPayload(),createdAt:new Date().toISOString()},filename('.blackboard.json'));status('Project downloaded with source image and settings.');}
$('saveProject').onclick=saveProject;$('openProject').onclick=()=>$('projectInput').click();
$('projectInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;const token=++loadingToken;try{if(file.size>50000000)throw Error('Project exceeds the 50 MB limit.');const data=JSON.parse(await file.text());if(data.kind!=='blackboard-studio-project'||data.version!==1)throw Error('Choose a Blackboard Studio project file, not a build plan.');if(typeof data.source?.dataURL!=='string'||!/^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(data.source.dataURL))throw Error('Project has an invalid source image.');if(token!==loadingToken)return;await installSource(data.source.dataURL,String(data.source.name||'project-image'),data.settings,token,data.retouches);toast('Project restored.');}catch(err){toast(err instanceof SyntaxError?'This file is not valid JSON.':err.message);}finally{e.target.value='';}};
function startAuxiliary(type){
 if(!source||isGrayMap())return;stopAuxiliary();const input=preparedSource(176),snapshot=clone(s),revision=sourceRevision,key=processingKey();auxiliaryJob=type;
 try{auxiliaryWorker=new Worker(workerURL);}catch(err){toast('Could not start style previews: '+err.message);auxiliaryJob='';return;}
 if(type==='gallery'){$('galleryGrid').replaceChildren();$('galleryProgress').hidden=false;$('galleryProgress').value=0;$('galleryDialog').showModal();}else{setBusy('Comparing styles…');status('Finding a tone-based suggestion…');}
 auxiliaryWorker.onerror=e=>{stopAuxiliary();toast(e.message||'Style comparison failed.');status('Style comparison stopped.');};
 auxiliaryWorker.onmessage=({data})=>{
  if(revision!==sourceRevision||key!==processingKey()){stopAuxiliary();return;}
  if(data.type==='error'){stopAuxiliary();toast(data.message);return;}
  if(data.type==='thumbnail'){
   if(type==='gallery'){
    const button=document.createElement('button');button.className='gallery-item';button.dataset.galleryPreset=data.preset;if(data.preset===s.preset)button.classList.add('active');
    const canvas=document.createElement('canvas');canvas.width=data.w;canvas.height=data.h;canvas.getContext('2d').putImageData(new ImageData(E.rgba(data.mask,data.w,data.h,isMap()?'mask':s.renderMode),data.w,data.h),0,0);
    const name=document.createElement('strong');name.textContent=E.PRESETS[data.preset].name;const desc=document.createElement('span');desc.textContent=E.PRESETS[data.preset].desc;button.append(canvas,name,desc);button.onclick=()=>{$('galleryDialog').close();choosePreset(data.preset);};$('galleryGrid').append(button);$('galleryProgress').value=data.progress;
   }else setBusy(`Comparing styles · ${Math.round(data.progress*100)}%`);
  }
  if(data.type==='progress')setBusy(`${data.stage||'Refining suggestion'} · ${Math.round(data.progress*100)}%`);
  if(data.type==='complete'){stopAuxiliary();$('galleryProgress').hidden=true;}
  if(data.type==='optimized'){
   stopAuxiliary();s=E.settings({...data.best.settings,planName:s.planName,renderMode:s.renderMode,exportMode:s.exportMode,ratioLocked:s.ratioLocked,quality:s.quality,wallFacing:s.wallFacing});remember();sync();scheduleRender();toast(`Suggested ${E.PRESETS[s.preset].name}. Undo to compare with your previous settings.`);
  }
 };
 auxiliaryWorker.postMessage({id:Date.now(),type,gray:input.gray,w:input.w,h:input.h,settings:snapshot},[input.gray.buffer]);
}
// Mega comparison is opt-in and never applies a candidate automatically.
let searchResult=null,selectedCandidate=-1,searchContext=null,abCurrent=null,abCandidate=null,abCachedIndex=null,abCachedPalette=null;
function clearSearchCache(){abCurrent=abCandidate=null;abCachedIndex=abCachedPalette=null;}
function setSearchRunning(running){
 for(const id of ['searchDepth','searchGoal','searchStyle','searchMix','searchFullSize','searchPixelBudget','startSearch'])$(id).disabled=running;
 $('searchMix').disabled=running||$('searchStyle').value==='current';
 $('cancelSearch').hidden=!running;$('startSearch').textContent=running?'Searching…':'Start comparison ↗';
}
function paintSearch(canvas,entry){
 if(!entry||!searchResult)return;
 const palette=isMap()?'mask':s.renderMode;
 const temporary=document.createElement('canvas');temporary.width=searchResult.w;temporary.height=searchResult.h;
 temporary.getContext('2d').putImageData(new ImageData(E.rgba(entry.mask,temporary.width,temporary.height,palette),temporary.width,temporary.height),0,0);
 const scale=Math.min(1,320/Math.max(temporary.width,temporary.height));canvas.width=Math.max(1,Math.round(temporary.width*scale));canvas.height=Math.max(1,Math.round(temporary.height*scale));
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(temporary,0,0,canvas.width,canvas.height);
 temporary.width=temporary.height=1;
}
function drawAB(){
 if(!searchResult||!$('megaDialog').open)return;const entry=selectedCandidate<0?searchResult.baseline:searchResult.candidates[selectedCandidate];
 const {w,h}=searchResult,canvas=$('abCanvas'),palette=isMap()?'mask':s.renderMode;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;const ctx=canvas.getContext('2d');
 if(abCachedPalette!==palette||!abCurrent){abCurrent=document.createElement('canvas');abCurrent.width=w;abCurrent.height=h;abCurrent.getContext('2d').putImageData(new ImageData(E.rgba(searchResult.baseline.mask,w,h,palette),w,h),0,0);abCachedIndex=null;abCachedPalette=palette;}
 if(abCachedIndex!==selectedCandidate||!abCandidate){abCandidate=document.createElement('canvas');abCandidate.width=w;abCandidate.height=h;abCandidate.getContext('2d').putImageData(new ImageData(E.rgba(entry.mask,w,h,palette),w,h),0,0);abCachedIndex=selectedCandidate;}
 ctx.imageSmoothingEnabled=false;ctx.drawImage(abCandidate,0,0);
 const cut=Math.floor(w*Number($('abSplit').value)/100);
 if(cut)ctx.drawImage(abCurrent,0,0,cut,h,0,0,cut,h);
 if(cut>0&&cut<w){ctx.fillStyle='#b7c5ef';ctx.fillRect(cut,0,1,h);}
 const mode=$('abZoom').value,stage=$('abStage'),fit=BlackboardViewport.scale(w,h,Math.max(1,stage.clientWidth-32),Math.max(1,stage.clientHeight-32),mode);
 canvas.style.width=fit.width+'px';canvas.style.height=fit.height+'px';canvas.style.imageRendering=mode==='fit'?'auto':'pixelated';
 $('abLabel').textContent=`Current / ${selectedCandidate<0?'Current':candidateName(entry.settings)} · ${w} × ${h}`;
}
$('abSplit').oninput=()=>requestAnimationFrame(drawAB);$('abZoom').onchange=()=>{$('abStage').scrollTop=0;$('abStage').scrollLeft=0;drawAB();};
new ResizeObserver(()=>{if(searchResult&&!$('searchAB').hidden)drawAB();}).observe($('abStage'));
function candidateName(cfg){return E.PRESETS[cfg.preset].name+(cfg.mixOn?' + '+E.PRESETS[cfg.mixPreset].name:'');}
function candidateDescription(cfg){
 const parts=[];
 const spec=E.PRESETS[cfg.preset].lab, vals=cfg.labVals[cfg.preset];
 spec.forEach((l,i)=>{if(l.label!=='Unused'&&vals[i]!==l.def)parts.push(`${l.label.toLowerCase()} ${vals[i]}`);});
 parts.push(`gamma ${(cfg.gamma/100).toFixed(2)}`);
 if(cfg.contrast)parts.push(`contrast ${cfg.contrast}`);
 if(cfg.sharpness)parts.push(`sharpness ${cfg.sharpness}`);
 if(cfg.localContrast)parts.push(`local contrast ${cfg.localContrast}%`);
 if(cfg.whiteProtect)parts.push(`bright protect ${cfg.whiteProtect}%`);
 if(cfg.lineWeight)parts.push(`line ${cfg.lineWeight>0?'+':''}${cfg.lineWeight}px`);
 if(cfg.denoise)parts.push(`denoise ${cfg.denoise}`);
 if(cfg.minComponent)parts.push(`islands < ${cfg.minComponent}px`);
 if(cfg.gapRadius)parts.push(`gaps ${cfg.gapRadius}px`);
 if(cfg.holeFill)parts.push(`holes ≤ ${cfg.holeFill}px`);
 if(cfg.detailboost)parts.push('detail boost');
 if(cfg.mixOn)parts.push(cfg.mixMethod==='spatial'?`${cfg.mixRatio}% B`:cfg.mixMethod);
 return parts.join(' · ');
}
function selectCandidate(index){
 selectedCandidate=index;const entry=index<0?searchResult.baseline:searchResult.candidates[index];
 paintSearch($('searchBefore'),searchResult.baseline);paintSearch($('searchAfter'),entry);$('searchPreview').hidden=false;$('searchAB').hidden=false;drawAB();
 $('candidatePreviewLabel').textContent=index<0?'CURRENT SETTINGS':candidateName(entry.settings).toUpperCase();
 document.querySelectorAll('[data-candidate]').forEach(btn=>{const chosen=+btn.dataset.candidate===index;btn.classList.toggle('active',chosen);btn.setAttribute('aria-pressed',chosen);});
 $('applySearch').disabled=index<0;
}
function showSearchResults(){
 $('searchResults').replaceChildren();
 const entries=[searchResult.baseline,...searchResult.candidates];
 entries.forEach((entry,i)=>{
  const button=document.createElement('button');button.className='search-card';button.dataset.candidate=String(i-1);button.setAttribute('aria-pressed','false');
  const canvas=document.createElement('canvas');paintSearch(canvas,entry);
  const tag=document.createElement('span');tag.className='eyebrow';tag.textContent=i===0?'YOUR CURRENT VERSION':`CANDIDATE ${String(i).padStart(2,'0')}`;
  const name=document.createElement('strong');name.textContent=i===0?'Current settings':candidateName(entry.settings);
  const score=document.createElement('span');score.className='candidate-score';const delta=(entry.score-searchResult.baseline.score)*100;score.textContent=`${(entry.score*100).toFixed(1)} / 100`+(i?` · ${delta>=0?'+':''}${delta.toFixed(1)} vs current`:' · baseline');
  const desc=document.createElement('small');desc.textContent=candidateDescription(entry.settings)+` · ${entry.effort.drawPixels.toLocaleString()} draw pixels · ${entry.effort.activeBoards} boards with ink`;
  button.append(tag,canvas,name,score,desc);button.onclick=()=>selectCandidate(i-1);$('searchResults').append(button);
 });
 const better=searchResult.candidates.findIndex(c=>c.score>searchResult.baseline.score+0.00001);selectCandidate(better);
 const elapsed=(searchResult.elapsed/1000).toFixed(1);
 $('searchStatus').textContent=`${searchResult.evaluated.toLocaleString()} candidates · ${searchResult.mixCount} mixes · ${searchResult.rechecked} rechecked · tuned ${E.PRESETS[searchResult.tunedStyle].name} · ${elapsed}s`+(searchResult.limited?' · time limit reached':'');
 if(!searchResult.candidates.length)$('searchStatus').textContent+=' · no checked alternative meets the budget or differs from current';
 else if(better<0)$('searchStatus').textContent+=' · current settings scored highest';
 $('searchNote').textContent=`Ranked for ${searchResult.goal==='outline'?'clean outlines':searchResult.goal==='clean'?'less noise':searchResult.goal==='tone'?'tonal fidelity':'balance'} at ${searchResult.w} × ${searchResult.h}${searchResult.fullResolution?' (actual wall resolution)':' (preview resolution)'}. Scores are heuristic. ${searchResult.maxDrawPixels?'Draw-pixel budget: '+searchResult.maxDrawPixels.toLocaleString()+'. ':''}Use 100% zoom in A/B to inspect details before applying.`;
}
function openSearch(){
 if(!source||isGrayMap())return;stopAuxiliary();clearSearchCache();const {w,h}=outputSize();$('searchFullSize').checked=w*h<=1500000;searchResult=null;searchContext=null;selectedCandidate=-1;$('searchResults').replaceChildren();$('searchPreview').hidden=true;$('searchAB').hidden=true;$('applySearch').disabled=true;$('searchProgress').hidden=true;$('searchStatus').textContent='Ready to explore. Your current settings stay untouched.';setSearchRunning(false);$('megaDialog').showModal();
}
function startSearch(){
 if(!source||isGrayMap())return;stopAuxiliary();clearSearchCache();searchResult=null;selectedCandidate=-1;$('applySearch').disabled=true;$('searchResults').replaceChildren();$('searchPreview').hidden=true;$('searchAB').hidden=true;
 const fullCheck=$('searchFullSize').checked||Number($('searchPixelBudget').value)>0;const input=preparedSource(160),fine=preparedSource(fullCheck?undefined:320),snapshot=clone(s),revision=sourceRevision,key=processingKey();searchContext={revision,key};
 // Keep search's full-size dimension assertion aligned when running in 1-bit Map Art mode.
 const searchSettings=isMap()?{...snapshot,boardsWide:snapshot.mapsWide*8,boardsHigh:snapshot.mapsHigh*8}:snapshot;
 try{auxiliaryWorker=new Worker(workerURL);}catch(err){toast('Could not start comparison: '+err.message);return;}
 const worker=auxiliaryWorker;auxiliaryJob='search';setSearchRunning(true);$('searchProgress').hidden=false;$('searchProgress').value=0;$('searchStatus').textContent='Ranking styles before fine-tuning…';setBusy();
 worker.onerror=e=>{if(auxiliaryWorker!==worker)return;stopAuxiliary();$('searchStatus').textContent='Comparison failed. Your settings are unchanged.';toast(e.message||'Search failed.');};
 worker.onmessage=({data})=>{
  if(auxiliaryWorker!==worker)return;
  if(revision!==sourceRevision||key!==processingKey()){stopAuxiliary();return;}
  if(data.type==='error'){stopAuxiliary();$('searchStatus').textContent='Comparison failed: '+data.message;return;}
  if(data.type==='searchProgress'){$('searchProgress').value=data.progress;$('searchStatus').textContent=`${data.stage} · ${data.evaluated} / ${data.budget} candidates · ${(data.elapsed/1000).toFixed(0)}s`;}
  if(data.type==='searchComplete'){
   worker.terminate();auxiliaryWorker=null;auxiliaryJob='';setSearchRunning(false);setBusy();searchResult=data;$('searchProgress').value=1;showSearchResults();
  }
 };
 worker.postMessage({id:Date.now(),type:'search',gray:input.gray,w:input.w,h:input.h,fine:{gray:fine.gray,w:fine.w,h:fine.h},settings:searchSettings,options:{budget:+$('searchDepth').value,goal:$('searchGoal').value,style:$('searchStyle').value,mixes:$('searchMix').checked,fullResolution:fullCheck,maxDrawPixels:Number($('searchPixelBudget').value)||0}},[input.gray.buffer,fine.gray.buffer]);
}
$('megaCompare').onclick=openSearch;$('startSearch').onclick=startSearch;$('cancelSearch').onclick=stopAuxiliary;
$('megaDialog').addEventListener('close',()=>{if(auxiliaryJob==='search')stopAuxiliary();clearSearchCache();});
$('applySearch').onclick=()=>{
 if(!searchResult||selectedCandidate<0)return;
 if(searchContext.revision!==sourceRevision||searchContext.key!==processingKey()){toast('Your image or settings changed. Run a new comparison.');$('applySearch').disabled=true;return;}
 const cfg=searchResult.candidates[selectedCandidate].settings;
 // Preserve presentation & board/map dimension choices made while the worker was running.
 s=E.settings({...cfg,boardsWide:s.boardsWide,boardsHigh:s.boardsHigh,mapsWide:s.mapsWide,mapsHigh:s.mapsHigh,planName:s.planName,renderMode:s.renderMode,exportMode:s.exportMode,ratioLocked:s.ratioLocked,quality:s.quality,wallFacing:s.wallFacing});
 remember();sync();$('megaDialog').close();scheduleRender();toast('Candidate applied at full resolution. Undo returns to your previous settings.');
};
$('searchStyle').onchange=()=>setSearchRunning(false);
$('gallery').onclick=()=>startAuxiliary('gallery');$('optimize').onclick=()=>startAuxiliary('optimize');
$('galleryDialog').addEventListener('close',()=>{if(auxiliaryJob==='gallery')stopAuxiliary();});
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>$(button.dataset.close).close());
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.addEventListener('keydown',e=>{
 const editing=e.target.matches('input,textarea,select,[contenteditable]');const command=e.ctrlKey||e.metaKey;
 if(command&&e.key.toLowerCase()==='s'){e.preventDefault();saveProject();return;}
 if(editing||document.querySelector('dialog[open]'))return;
 if(command&&e.key.toLowerCase()==='z'){e.preventDefault();if(!e.shiftKey&&eraseMode&&retouches.length)undoRetouch();else historyMove(e.shiftKey?1:-1);}
 else if(command&&e.key.toLowerCase()==='y'){e.preventDefault();historyMove(1);}
 else if(!command&&e.key.toLowerCase()==='e'&&source)toggleEraseMode();
 else if(!command&&e.key==='Escape'&&eraseMode)toggleEraseMode(false);
 else if(!command&&e.key.toLowerCase()==='g')toggleGrid();
 else if(!command&&e.key.toLowerCase()==='f'){zoom='fit';applyZoom();}
 else if(!command&&(e.key==='+'||e.key==='='))nudgeZoom(1);
 else if(!command&&e.key==='-')nudgeZoom(-1);
 else if(e.key==='?')$('helpDialog').showModal();
});
// Recovery is off until enabled; saved drafts are offered, never silently loaded.
const draftStore=new BlackboardDraftStore();let draftTimer=null,recoveryDraft=null,draftWrites=Promise.resolve();
function projectPayload(){const p={kind:'blackboard-studio-project',version:1,settings:clone(s),source:{name:sourceName,dataURL:sourceURL}};if(retouches.length)p.retouches=clone(retouches);return p;}
function queueDraft(){
 if(!$('draftEnabled').checked||!source)return;
 clearTimeout(draftTimer);draftTimer=setTimeout(()=>{draftTimer=null;saveDraftNow();},600);
}
function saveDraftNow(){
 if(!$('draftEnabled').checked||!source)return draftWrites;
 const payload=projectPayload();
 draftWrites=draftWrites.catch(()=>{}).then(()=>draftStore.save(payload)).then(()=>{$('draftStatus').textContent='Recovery draft saved on this device.';recoveryDraft=payload;$('draftRecovery').hidden=false;}).catch(error=>{$('draftStatus').textContent=error.message;});
 return draftWrites;
}
$('draftEnabled').onchange=()=>{try{localStorage.setItem('blackboard-recovery-enabled',String($('draftEnabled').checked));}catch{}if($('draftEnabled').checked){$('draftStatus').textContent='Local recovery enabled.';queueDraft();}else{clearTimeout(draftTimer);draftTimer=null;$('draftStatus').textContent='Autosave paused. Existing draft is kept until deleted.';}};
$('restoreDraft').onclick=async()=>{if(!recoveryDraft)return;try{clearTimeout(draftTimer);await draftWrites;const project=await draftStore.read();if(!project)throw Error('No recovery draft is available.');await installSource(project.source.dataURL,project.source.name,project.settings,undefined,project.retouches);toast('Local recovery draft restored.');}catch(error){toast(error.message);}};
$('clearDraft').onclick=async()=>{clearTimeout(draftTimer);draftTimer=null;await draftWrites;try{await draftStore.clear();recoveryDraft=null;$('draftRecovery').hidden=true;$('draftStatus').textContent='Local draft deleted.';}catch(error){toast(error.message);}};
async function initializeDraft(){
 try{try{$('draftEnabled').checked=localStorage.getItem('blackboard-recovery-enabled')==='true';}catch{}
 recoveryDraft=await draftStore.read();if(recoveryDraft){$('draftRecovery').hidden=false;$('draftStatus').textContent='A saved draft is available. Restore it when you want.';}
 }catch(error){$('draftEnabled').checked=false;$('draftEnabled').disabled=true;$('draftStatus').textContent=error.message;}
}
initializeDraft();
window.addEventListener('pagehide',e=>{if(draftTimer){clearTimeout(draftTimer);draftTimer=null;saveDraftNow();}renderWorker?.terminate();auxiliaryWorker?.terminate();if(!e.persisted)URL.revokeObjectURL(workerURL);});
sync();openTab('tune');
})();
