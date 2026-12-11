/* Cinematografia v4. Sem captura da roda do mouse ou bibliotecas de rolagem. */
(async () => {
 'use strict';
 const cfg=window.SITE_CONFIG||{};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(max-width:900px), (max-width:1024px) and (max-height:600px)');
 const fine=matchMedia('(hover:hover) and (pointer:fine)');
 if(mobile.matches&&fine.matches&&!reduced.matches&&!navigator.connection?.saveData){
  try{await import('./ram-film-chapters.js');}catch(error){console.warn('Capítulos do hero indisponíveis; usando rolagem nativa.',error);}
 }
 const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
 const smooth=(a,b,value)=>{const t=clamp((value-a)/(b-a));return t*t*(3-2*t);};
 const frameAt=(p,count=144)=>count>0?Math.round(clamp(p)*(count-1)):0;
 const hero=document.querySelector('.cine'),store=document.querySelector('.store-journey');
 const heroScenes=[...document.querySelectorAll('.hero-scene')];
 const storeScenes=[...document.querySelectorAll('.store-step')];
 const status=document.querySelector('#store-status');
 const mobilePoster=[...hero.querySelectorAll('.hero-poster source')].find(source=>source.media.includes('max-width')&&!source.media.includes('prefers-reduced-motion'));
 const posterImage=hero.querySelector('.hero-poster img'),initialMobilePoster=mobilePoster?.getAttribute('srcset'),initialDesktopPoster=posterImage?.getAttribute('src');
 let posterFallback=false;
 let raf=0,heroProgress=0,storeProgress=0,lastUpdate=0;
 const nativeHero=()=>mobile.matches&&hero.classList.contains('native-mobile');
 const chapterActive=()=>mobile.matches&&fine.matches&&!reduced.matches&&!saveData&&Boolean(window.ramMobileRuntime&&window.createRamChapterController);
 const filmClock=window.createRamChapterController?.(hero,chapterActive,schedule);
 const filmActive=chapterActive;
 const editorialStore=()=>mobile.matches&&store.classList.contains('editorial-mobile');
 const saveData=Boolean(navigator.connection?.saveData);
 document.documentElement.classList.add('cinema-ready');
 const filmStyles=document.createElement('style');
 filmStyles.media='(prefers-reduced-motion:no-preference) and (max-width:900px), (prefers-reduced-motion:no-preference) and (max-width:1024px) and (max-height:600px)';
 if(!saveData){
  filmStyles.textContent='.cine.native-mobile:not(.frames-unavailable) .hero-poster{visibility:visible;transition:none;opacity:1}.cine.native-mobile #hero-canvas{transition:none}';
  document.head.append(filmStyles);
 }
 const chapterStyle=document.createElement('style');
 chapterStyle.textContent='.cine.ram-chapters:not(.frames-unavailable){height:100vh;height:100dvh;min-height:0}.cine.ram-chapters:not(.frames-unavailable) .stage{height:100vh;height:100dvh;min-height:0}.cinema-ready .cine.ram-chapters:not(.frames-unavailable)+.store-journey:not(.frames-unavailable){margin-top:0}@media (min-width:901px) and (min-height:601px),(min-width:1025px){.cine.ram-chapters .hero-poster img{object-fit:contain}}';
 document.head.append(chapterStyle);
 const syncChapters=()=>hero.classList.toggle('ram-chapters',filmActive());
 reduced.addEventListener('change',syncChapters);
 syncChapters();
 if(filmActive()&&!mobile.matches)posterImage.src='assets/ram-mobile-native/web/f_001.webp';
 document.addEventListener('visibilitychange',()=>schedule());
 function scrollProgress(element){const pin=element.querySelector('.stage,.store-stage');return clamp(-element.getBoundingClientRect().top/Math.max(1,element.offsetHeight-(pin?.offsetHeight||innerHeight)));}
 function storyState(progress,bounds,compact=false){
  let index=bounds.length-2;
  for(let i=0;i<bounds.length-1;i++)if(progress<bounds[i+1]){index=i;break;}
  const local=clamp((progress-bounds[index])/(bounds[index+1]-bounds[index]));
  const enter=index===0?1:smooth(compact?0:.04,compact?.12:.20,local);
  const exit=index===bounds.length-2?1:1-smooth(compact?.88:.77,compact?1:.97,local);
  return {index,opacity:enter*exit};
 }
 function paintStory(elements,progress,bounds,staticAll=false,forceStatic=false){
  const state=storyState(progress,bounds,elements===heroScenes&&nativeHero());
  elements.forEach((element,index)=>{
   const visible=(reduced.matches||forceStatic)?(staticAll||index===elements.length-1):index===state.index&&state.opacity>.01;
   const alpha=(reduced.matches||forceStatic)?(visible?1:0):(index===state.index?state.opacity:0);
   if(element.style.opacity===String(alpha)&&element.inert===!visible)return;
   element.style.setProperty('opacity',String(alpha));
   element.style.setProperty('transform',`translateY(${((1-alpha)*12).toFixed(2)}px)`);
   element.classList.toggle('is-active',visible);element.setAttribute('aria-hidden',String(!visible));element.inert=!visible;
  });
  return state.index;
 }
 class FrameSequence {
  constructor({section,canvas,url,mobileUrl,paintTarget,paintClass}){
   Object.assign(this,{section,canvas,url,paintTarget,paintClass});this.ctx=canvas?.getContext('2d',{alpha:false});
   this.cache=new Map();this.pending=new Set();this.failed=new Set();this.active=0;this.generation=0;this.near=false;this.initialized=false;this.manifest=null;this.progress=0;this.target=0;this.drawn=-1;this.variant=(mobile.matches||this.section===hero&&filmActive())?'mobile':'desktop';
   this.urls={desktop:url,mobile:mobileUrl||url};this.url=this.urls[this.variant];this.layered=false;this.layerCanvas=null;
   this.resize();
   if(url&&!this.ctx)section.classList.add('frames-unavailable');
   if(!url||!this.ctx)return;
   if('IntersectionObserver'in window)new IntersectionObserver(entries=>{this.near=entries[0].isIntersecting;if(this.near){this.initialize();this.pump();schedule();}else if(mobile.matches){this.generation++;this.active=0;this.pending.clear();this.cache.clear();this.preview=null;this.previewPending=null;this.drawn=-1;this.drawnImage=null;this.layerCanvas=null;this.environmentCanvas=null;this.filmCanvas=null;if(!this.manifest)this.initialized=false;this.paintTarget.classList.remove(this.paintClass);}},{rootMargin:'800px 0px'}).observe(section);
   else{this.near=true;this.initialize();}
  }
  async initialize(){
   if(this.initialized||reduced.matches||!this.url||!this.ctx||(this.section===store&&editorialStore()))return;
   this.initialized=true;
   this.section.dataset.frameState='fetching-manifest';
   const generation=this.generation;
   try{
    const response=await fetch(this.desktopHero?(cfg.heroFramesManifestoDesktopScroll||this.url):this.url);if(!response.ok)throw Error('manifest');const manifest=await response.json();
    if(generation!==this.generation)return;
    const layered=manifest.kind==='layered-still',item=manifest.variants?.[this.variant];
    if(!Number.isInteger(manifest.total)||manifest.total<(layered?1:2)||!Number.isInteger(manifest.startIndex)||!Number.isInteger(manifest.padding))throw Error('frames');
    if(!item||!Number.isInteger(item.width))throw Error('variant');
    if(layered){if(!/^assets\/[a-zA-Z0-9_/-]+\.webp$/.test(item.image)||item.image.includes('..'))throw Error('image');for(const crop of [item.skyCrop,item.groundCrop,item.subjectCrop])if(!Array.isArray(crop)||crop.length!==4||!crop.every(Number.isFinite)||crop[0]<0||crop[1]<0||crop[2]>1||crop[3]>1||crop[0]>=crop[2]||crop[1]>=crop[3])throw Error('crop');}
    else if(!/^assets\/[a-zA-Z0-9_/-]+\/f_\{index\}\.webp$/.test(item.pattern)||item.pattern.includes('..'))throw Error('variant');
    this.layered=layered;
    delete this.section.dataset.framesFailure;this.section.dataset.frameState='loading-image';
    this.manifest=manifest;this.section.classList.remove('frames-unavailable');this.section.classList.add('frames-ready');this.target=frameAt(this.progress,manifest.total);this.resize();this.loadPreview();this.pump();schedule();
   }catch(error){if(generation!==this.generation)return;this.section.dataset.framesFailure=error.message;this.section.dataset.frameState='fallback';this.section.classList.remove('frames-ready');this.section.classList.add('frames-unavailable');this.initialized=false;if(status&&this.section===store)status.textContent='As imagens em movimento não estão disponíveis. A fotografia da loja permanece visível.';schedule();}
  }
  get desktopHero(){return this.section===hero&&this.variant==='desktop'&&!mobile.matches;}
  get native(){return this.section===hero&&(nativeHero()||filmActive());}
  loadPreview(){
   const url=this.manifest?.variants[this.variant]?.preview;
   if((this.section===hero&&filmActive())||!this.native||!url||this.preview||this.previewPending||saveData)return;
   const generation=this.generation,image=new Image();
   this.previewPending=image;
   image.src=url;
   image.decode().then(()=>{
    if(generation!==this.generation)return;
    this.preview=image;
    schedule();
   }).catch(()=>{}).finally(()=>{if(this.previewPending===image)this.previewPending=null;});
  }
  urlFor(index){const variant=this.manifest.variants[this.variant];if(this.layered)return variant.image;const p=index/(this.manifest.total-1),overview=variant.overview;if(overview&&(p<.22||p>=.82))return overview.pattern.replace('{index}',String(Math.round(p*(overview.total-1))+1).padStart(3,'0'));return variant.pattern.replace('{index}',String(index+this.manifest.startIndex).padStart(this.manifest.padding,'0'));}
  request(index){
   if(!this.manifest||!this.near||reduced.matches)return;
   const budget=saveData?1:this.desktopHero?6:this.native?(this.section===hero&&filmActive()&&mobile.matches?4:filmActive()?7:4):mobile.matches?2:3;
   if(this.active>=budget||this.cache.has(index)||this.pending.has(index)||this.failed.has(index))return;
   const generation=this.generation;this.active++;this.pending.add(index);
   const runtime=this.section===hero&&filmActive()&&mobile.matches?window.ramMobileRuntime:null;
   const started=runtime?.record?performance.now():0;
   runtime?.record?.('load-start',{frame:index,...runtime.snap(this)});
   const image=new Image();image.decoding='async';
   const ready=()=>{
    if(generation!==this.generation)return;
    this.section.dataset.frameState='image-ready';
    this.active--;this.pending.delete(index);this.cache.set(index,image);
   const limit=mobile.matches?(this.manifest.variants[this.variant].cacheFrames||(this.section===hero?8:6)):26;
    if(runtime)runtime.trim(this);
    else if(this.cache.size>limit){const far=[...this.cache.keys()].filter(key=>this.section!==hero||(key!==0&&(!this.desktopHero||key!==this.drawn)&&key!==this.manifest.total-1)).sort((a,b)=>Math.abs(b-this.target)-Math.abs(a-this.target));while(this.cache.size>limit&&far.length)this.cache.delete(far.shift());}
    runtime?.record?.('load-ready',{frame:index,ms:performance.now()-started,...runtime.snap(this)});
    if(!this.native&&!this.desktopHero)this.draw();
    this.pump();schedule();
   };
   const failed=()=>{
    if(generation!==this.generation)return;
    this.active--;this.pending.delete(index);this.failed.add(index);
    runtime?.record?.('load-error',{frame:index,ms:performance.now()-started,...runtime.snap(this)});
    const usable=[...this.cache.keys()].some(key=>Math.abs(key-this.target)<=3);
    if((this.layered||this.failed.size>6)&&!usable&&!this.preview){this.near=false;this.section.classList.remove('frames-ready');this.section.classList.add('frames-unavailable');if(status&&this.section===store)status.textContent='A fotografia da loja está disponível como alternativa às imagens em movimento.';schedule();}
    this.pump();
   };
   image.fetchPriority=index===this.target||index===this.desired?'high':'low';
   if(runtime){runtime.load(image,this.urlFor(index),ready,failed);return;}
   const decodeBeforePaint=this.native||this.desktopHero;
   if(!decodeBeforePaint){image.onload=ready;image.onerror=failed;}
   image.src=this.urlFor(index);
   if(decodeBeforePaint)image.decode().then(ready,failed);
  }
  pump(){
   if(!this.manifest||!this.near||reduced.matches)return;
   const connection=navigator.connection?.effectiveType||'';
   const step=this.section===store&&tourActive()?1:saveData||connection.includes('2g')?3:connection==='3g'?2:1,total=this.manifest.total;const desired=Math.min(total-1,Math.round(this.target/step)*step);
   this.request(desired);
   if(this.desktopHero){
    const aim=this.desired??desired;
    const direction=Math.sign(aim-desired)||this.direction||1;
    this.request(aim);
    for(let distance=step;distance<=6*step;distance+=step){
     this.request(clamp(desired+direction*distance,0,total-1));
     this.request(clamp(aim+direction*distance,0,total-1));
     if(distance<=2*step)this.request(clamp(desired-direction*distance,0,total-1));
    }
    return;
   }
   if(this.section===hero&&filmActive()&&mobile.matches){window.ramMobileRuntime.pump(this);return;}
   if(this.native&&filmActive()){
    const direction=Math.sign((this.desired??desired)-desired)||this.direction||1;
    for(let offset=1;offset<=7;offset++)this.request(clamp(desired+offset*direction,0,total-1));
    for(let offset=1;offset<=3;offset++)this.request(clamp(desired-offset*direction,0,total-1));
    return;
   }
   if(this.native){
    this.loadPreview();
    this.request(this.desired ?? desired);
    if(this.preview&&Math.abs(desired-this.desired)>10)return;
    const direction=Math.sign((this.desired??desired)-desired)||this.direction||1;
    for(let offset=step;offset<=4*step;offset+=step){
     this.request(clamp(desired+offset*direction,0,total-1));
     this.request(clamp(desired-offset*direction,0,total-1));
    }
    return;
   }
   if(this.section===hero){this.request(0);this.request(total-1);}
   const radius=mobile.matches?(this.manifest.variants[this.variant].neighborRadius??2):this.section===hero?4:5;
   for(let distance=step;distance<=step*radius;distance+=step){if(desired+distance<total)this.request(desired+distance);if(desired-distance>=0)this.request(desired-distance);}
  }
  resize(){
   if(!this.canvas)return;
   const rect=this.canvas.getBoundingClientRect(),variant=this.manifest?.variants?.[this.variant];
   const usefulDpr=mobile.matches&&this.section===hero&&variant?.fit==='native-portrait'?Math.min(variant.width/Math.max(1,rect.width),variant.height/Math.max(1,rect.height)):3;
   const dpr=mobile.matches?Math.min(devicePixelRatio||1,3,usefulDpr,Math.sqrt(2000000/Math.max(1,rect.width*rect.height))):Math.min(devicePixelRatio||1,2,this.section===hero?(variant?.width||1920)/Math.max(1,rect.width):2);
   const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
   const renderAspect=rect.width/Math.max(1,rect.height);
   const geometryChanged=this.renderAspect!==renderAspect;
   this.renderAspect=renderAspect;
   const previous=this.section===hero&&filmActive()&&this.drawn>=0
    ? {index:this.drawn,image:this.drawnImage} : null;
   if(geometryChanged&&this.native)this.drawn=-1;
   if(this.canvas.width!==width||this.canvas.height!==height){
    if(this.section===hero&&filmActive()&&mobile.matches)window.ramMobileRuntime.record?.('canvas-size',{width,height,css:[rect.width,rect.height]});
    this.canvas.width=width;this.canvas.height=height;this.drawn=-1;this.layerCanvas=null;this.environmentCanvas=null;this.filmCanvas=null;}
   if(this.drawn<0&&previous?.image&&width&&height){
    this.drawNativePortrait(previous.image,previous.index);
    this.drawn=previous.index;
    this.drawnImage=previous.image;
    return;
   }
   this.draw();
  }
  drawLayeredHero(image){
   const ctx=this.ctx,{width:w,height:h}=this.canvas,v=this.manifest.variants[this.variant],p=clamp(this.progress);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   if(!this.environmentCanvas){
    const environment=document.createElement('canvas');environment.width=w;environment.height=h;const ec=environment.getContext('2d');
    const [x,y,r,b]=v.skyCrop,sw=(r-x)*image.naturalWidth,sh=(b-y)*image.naturalHeight;
    const scale=Math.max(w/sw,h/sh),cw=w/scale,ch=h/scale;
    ec.drawImage(image,x*image.naturalWidth+(sw-cw)/2,y*image.naturalHeight+(sh-ch)/2,cw,ch,0,0,w,h);
    const shade=ec.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#040b13f5');shade.addColorStop(.4,'#040b1370');shade.addColorStop(.85,'#040b13');ec.fillStyle=shade;ec.fillRect(0,0,w,h);this.environmentCanvas=environment;
   }
   ctx.drawImage(this.environmentCanvas,0,0);
   if(!this.layerCanvas){
    // Plano fotográfico contínuo: veículo, vegetação e contato dos pneus com
    // o solo pertencem à mesma tomada. Não desenhar sombras sob as rodas.
    const [sx,sy,sr,sb]=v.subjectCrop,sw=(sr-sx)*image.naturalWidth,sh=(sb-sy)*image.naturalHeight;
    const plate=document.createElement('canvas');plate.width=w;plate.height=Math.round(w*sh/sw);
    const pc=plate.getContext('2d');pc.imageSmoothingQuality='high';pc.drawImage(image,sx*image.naturalWidth,sy*image.naturalHeight,sw,sh,0,0,plate.width,plate.height);
    pc.globalCompositeOperation='destination-in';const blend=pc.createLinearGradient(0,0,0,plate.height);
    blend.addColorStop(0,'transparent');blend.addColorStop(.25,'#000');blend.addColorStop(.91,'#000');blend.addColorStop(1,'transparent');pc.fillStyle=blend;pc.fillRect(0,0,plate.width,plate.height);this.layerCanvas=plate;
   }
   const landscape=w>h,dpr=w/this.canvas.getBoundingClientRect().width;
   const scale=landscape?.97+.03*p:1,lw=(landscape?Math.min(w*.60,(h-100*dpr)*this.layerCanvas.width/this.layerCanvas.height):w)*scale,lh=this.layerCanvas.height*lw/this.layerCanvas.width;
   const top=landscape?86*dpr:h*v.subjectTop+(.5-p)*h*v.parallax,left=landscape?w*.4+(w*.6-lw)/2:(w-lw)/2;
   ctx.drawImage(this.layerCanvas,left,top,lw,lh);
   const finish=ctx.createLinearGradient(0,h*.76,0,h);finish.addColorStop(0,'transparent');finish.addColorStop(1,'#040b13');ctx.fillStyle=finish;ctx.fillRect(0,h*.76,w,h*.24);
  }
  drawDirectedFilm(image){
   const ctx=this.ctx,{width:w,height:h}=this.canvas,landscape=w>h,dpr=w/this.canvas.getBoundingClientRect().width;
   // A superfície usa UM plano do vídeo. Sem silhuetas, chão reconstruído,
   // sombras sintéticas, deslocamentos de câmera CSS ou céu de outra foto.
   ctx.fillStyle='#040b13';ctx.fillRect(0,0,w,h);
   const fw=landscape?Math.min(w*.65,(h-80*dpr)*image.naturalWidth/image.naturalHeight):w;
   const fh=fw*image.naturalHeight/image.naturalWidth;
   const left=landscape?w-fw:0,top=landscape?Math.max(72*dpr,(h-fh)/2):Math.max(h*.38,Math.min(h*.51,h-fh-65*dpr));
   if(!this.filmCanvas||this.filmCanvas.width!==Math.round(fw)||this.filmCanvas.height!==Math.round(fh)){
    this.filmCanvas=document.createElement('canvas');this.filmCanvas.width=Math.round(fw);this.filmCanvas.height=Math.round(fh);
   }
   const fc=this.filmCanvas.getContext('2d');fc.globalCompositeOperation='source-over';fc.clearRect(0,0,this.filmCanvas.width,this.filmCanvas.height);fc.imageSmoothingEnabled=true;fc.imageSmoothingQuality='high';fc.drawImage(image,0,0,this.filmCanvas.width,this.filmCanvas.height);
   fc.globalCompositeOperation='destination-in';const edge=fc.createLinearGradient(0,0,0,fh);edge.addColorStop(0,'transparent');edge.addColorStop(.17,'#000');edge.addColorStop(.94,'#000');edge.addColorStop(1,'transparent');fc.fillStyle=edge;fc.fillRect(0,0,fw,fh);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(this.filmCanvas,left,top,fw,fh);
   this.section.dataset.mediaRect=[left/dpr,top/dpr,fw/dpr,fh/dpr].map(n=>n.toFixed(1)).join(',');
  }
  drawNativePortrait(image,index,tile=null){
   const ctx=this.ctx,{width:w,height:h}=this.canvas;
   const iw=tile?180:image.naturalWidth,ih=tile?320:image.naturalHeight;
   if(filmActive()&&!mobile.matches){
    const scale=Math.min(w/iw,h/ih),width=iw*scale,height=ih*scale;
    ctx.fillStyle='#040b13';ctx.fillRect(0,0,w,h);
    ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height);
    return;
   }
   // A geometria pertence ao palco, e nao ao frame, ao DPR ou ao sentido do scroll.
   const sourceAspect=iw/ih;
   const stageAspect=this.renderAspect;
   const cropWidth=Math.min(1,stageAspect/sourceAspect);
   const cropHeight=Math.min(1,sourceAspect/stageAspect);
   const left=(1-cropWidth)/2,top=(1-cropHeight)/2;
   const source=[left*iw,top*ih,cropWidth*iw,cropHeight*ih];
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.drawImage(image,source[0]+(tile?.x??0),source[1]+(tile?.y??0),source[2],source[3],0,0,w,h);
   this.section.dataset.nativeCrop=JSON.stringify({index,source,normalized:[left,top,cropWidth,cropHeight],width:w,height:h});
  }
  drawPortraitStore(image){
   const ctx=this.ctx,{width:w,height:h}=this.canvas,dpr=w/this.canvas.getBoundingClientRect().width;
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.fillStyle='#040b13';ctx.fillRect(0,0,w,h);
   const landscape=w>h,available=Math.max(1,h-(landscape?100:366)*dpr);
   const fw=Math.min(landscape?w*.54:w,available*.8),fh=fw*1.25;
   const left=landscape?(w*.56-fw)/2:(w-fw)/2,top=76*dpr;
   // Um único plano 4:5 por instante, exportado do MOV original 4K.
   ctx.drawImage(image,left,top,fw,fh);
   const fade=ctx.createLinearGradient(0,top+fh*.90,0,top+fh);fade.addColorStop(0,'transparent');fade.addColorStop(1,'#040b13');ctx.fillStyle=fade;ctx.fillRect(left,top+fh*.90,fw,fh*.10);
  }
  drawNativeFrame(){
   const last=this.manifest.total-1;
   let index=this.target,image=this.cache.get(index),tile=null;
   if(!image&&this.preview){
    const slot=index>=last-1?Math.ceil(last/4):Math.round(index/4);
    index=Math.min(last,slot*4);
    for(let offset=0;offset<=Math.abs(index-this.target);offset++){
     const detail=[this.target+offset*this.direction,this.target-offset*this.direction].find(key=>this.cache.has(key));
     if(detail!==undefined){index=detail;break;}
    }
    image=this.cache.get(index);
    if(!image){
     image=this.preview;
     tile={x:(slot%7)*180,y:Math.floor(slot/7)*320};
    }
   }
   if(!image){
    if(filmActive())return;
    if(!this.cache.size)return;
    index=[...this.cache.keys()].reduce((best,key)=>Math.abs(key-this.target)<Math.abs(best-this.target)?key:best);
    if(this.drawn>=0&&Math.abs(index-this.target)>3)return;
    image=this.cache.get(index);
   }
   if(this.moving&&this.drawn>=0&&(index-this.drawn)*this.direction<0&&Math.abs(this.target-this.drawn)<=2)return;
   if(index===this.drawn&&image===this.drawnImage)return;
   const record=this.section===hero&&filmActive()&&mobile.matches?window.ramMobileRuntime.record:null;
   const started=record?performance.now():0;
   this.drawNativePortrait(image,index,tile);
   record?.('draw',{frame:index,ms:performance.now()-started,...window.ramMobileRuntime.snap(this)});
   this.drawn=index;
   this.drawnImage=image;
   this.paintTarget.classList.add(this.paintClass);
   this.section.dataset.frameIndex=String(index);
   this.section.dataset.frameQuality=tile?'preview':'detail';
  }
  draw(){
   if(this.native&&this.manifest&&!reduced.matches&&this.canvas.width&&this.canvas.height){
    this.drawNativeFrame();
    return;
   }
   if(!this.ctx||!this.cache.size||reduced.matches||!this.canvas.width||!this.canvas.height)return;
   const closest=[...this.cache.keys()].reduce((best,key)=>Math.abs(key-this.target)<Math.abs(best-this.target)?key:best);
   if(this.section===hero&&!this.desktopHero&&this.drawn>=0&&Math.abs(closest-this.target)>3&&Math.abs(this.drawn-this.target)>3)return;
   if(this.layered){if(closest===this.drawn&&this.lastLayerProgress===this.progress)return;this.drawLayeredHero(this.cache.get(closest));this.lastLayerProgress=this.progress;this.drawn=closest;this.paintTarget.classList.add(this.paintClass);return;}
   if(closest===this.drawn)return;
   const image=this.cache.get(closest),{width,height}=this.canvas;
   const variant=this.manifest.variants[this.variant];
   this.section.dataset.frameIndex=String(closest);this.section.dataset.frameTarget=String(this.target);this.section.dataset.cacheSize=String(this.cache.size);
   if(mobile.matches&&variant.fit==='native-portrait'){this.drawNativePortrait(image,closest);this.drawn=closest;this.paintTarget.classList.add(this.paintClass);return;}
   if(mobile.matches&&variant.fit==='cinema-portrait'){this.drawDirectedFilm(image);this.drawn=closest;this.paintTarget.classList.add(this.paintClass);return;}
   if(mobile.matches&&variant.fit==='editorial-portrait'){this.drawPortraitStore(image);this.drawn=closest;this.paintTarget.classList.add(this.paintClass);return;}
   if(this.section===hero){
    // Cover verdadeiro: recorte da fonte com a mesma proporcao do backing store.
    // A imagem sempre preenche 0,0,width,height, sem esticar nem adicionar bordas.
    const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
    const sw=width/scale,sh=height/scale;
    const keys=variant.framing||[{at:0,x:.5,y:.5}];
    const p=closest/(this.manifest.total-1);
    let a=keys[0],b=keys[keys.length-1];
    for(let i=1;i<keys.length;i++){if(p<=keys[i].at){a=keys[i-1];b=keys[i];break;}a=keys[i];}
    const t=b.at===a.at?0:smooth(a.at,b.at,p);
    const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
    let sx=clamp(x*image.naturalWidth-sw/2,0,image.naturalWidth-sw);
    let sy=clamp(y*image.naturalHeight-sh/2,0,image.naturalHeight-sh); if(!mobile.matches) sy+=(image.naturalHeight-sh-sy)*smooth(.85,1,p);
    // Mobile: une fenêtre 4:3, avec une zone véhicule protégée. Si elle ne
    // tient pas dans le recadrage, l'image intégrale prime sur le remplissage.
    if(mobile.matches&&variant.fit==='subject'){
     const safe=variant.safeBounds?{...variant.safeBounds}:null;
     if(safe&&Number.isFinite(a.right)&&Number.isFinite(b.right))safe.right=a.right+(b.right-a.right)*t;
     if(safe&&(safe.right-safe.left)*image.naturalWidth<=sw+.01&&(safe.bottom-safe.top)*image.naturalHeight<=sh+.01){
      sx=clamp(sx,Math.max(0,safe.right*image.naturalWidth-sw),Math.min(image.naturalWidth-sw,safe.left*image.naturalWidth));
      sy=clamp(sy,Math.max(0,safe.bottom*image.naturalHeight-sh),Math.min(image.naturalHeight-sh,safe.top*image.naturalHeight));
     }else{
      const fit=Math.min(width/image.naturalWidth,height/image.naturalHeight),w=image.naturalWidth*fit,h=image.naturalHeight*fit;
      this.ctx.fillStyle='#040b13';this.ctx.fillRect(0,0,width,height);this.ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
      this.drawn=closest;this.paintTarget.classList.add(this.paintClass);return;
     }
    }
    this.ctx.imageSmoothingEnabled=true;this.ctx.imageSmoothingQuality='high';
    this.ctx.drawImage(image,sx,sy,sw,sh,0,0,width,height);
   }else{
   const fit=variant.fit==='contain'?Math.min:Math.max;
   const ratio=fit(width/image.naturalWidth,height/image.naturalHeight),w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
   const anchor=Number.isFinite(variant.verticalAnchor)?clamp(variant.verticalAnchor):.5;
   this.ctx.fillStyle='#040b13';this.ctx.fillRect(0,0,width,height);this.ctx.drawImage(image,(width-w)/2,(height-h)*anchor,w,h);
   }
   this.drawn=closest;this.paintTarget.classList.add(this.paintClass);
   if(status&&this.section===store&&status.textContent)status.textContent='';
  }
  setProgress(progress,desiredProgress=progress){
   this.progress=progress;
   if(!this.manifest)return;
   const target=frameAt(progress,this.manifest.total);
   this.moving=target!==this.target;
   this.direction=Math.sign(target-this.target)||this.direction||1;
   this.target=target;
   this.desired=frameAt(desiredProgress,this.manifest.total);
   if(this.native){
    this.section.dataset.frameTarget=String(target);
    this.section.dataset.cacheSize=String(this.cache.size);
   }
   this.draw();
   this.pump();
  }
  reset(){
   this.generation++;this.active=0;this.pending.clear();this.failed.clear();this.cache.clear();this.preview=null;this.previewPending=null;this.drawn=-1;this.drawnImage=null;this.variant=(mobile.matches||this.section===hero&&filmActive())?'mobile':'desktop';this.paintTarget.classList.remove(this.paintClass);this.resize();
   this.layerCanvas=null;this.environmentCanvas=null;this.filmCanvas=null;
   if(this.url!==this.urls[this.variant]){this.url=this.urls[this.variant];this.manifest=null;this.layered=false;this.initialized=false;}
   if(!this.manifest)this.initialized=false;
   if(!reduced.matches&&this.near){if(this.manifest)this.pump();else this.initialize();}
  }
 }

 const tourViewport=matchMedia('(max-width:760px) and (orientation:portrait)');
 const tourStage=store.querySelector('.store-stage');
 const tourPoster=store.querySelector('.store-poster img');
 const tourActive=()=>tourViewport.matches&&!reduced.matches&&!saveData&&!store.classList.contains('frames-unavailable');
 const syncTour=()=>{
  store.classList.toggle('tour-chapters',tourActive());
  store.classList.toggle('editorial-mobile',!tourActive());
  if(tourViewport.matches){
   if(!tourCue.isConnected)tourStage.append(tourCue);
   tourCue.style.setProperty('--tour-progress','25%');
   tourStill.reset();
  }
  else{
   tourCue.remove();
   const source=cfg.lojaFramesManifestoMobile;
   if(tour.urls.mobile!==source){tour.urls.mobile=source;tour.reset();}
   tour.resize();
   if(innerWidth>900&&!reduced.matches)tour.initialize();
  }
  schedule();
 };
 tourViewport.addEventListener('change',syncTour);
 reduced.addEventListener('change',syncTour);
 const tour=new FrameSequence({section:store,canvas:document.querySelector('#store-canvas'),url:cfg.lojaFramesManifesto,mobileUrl:cfg.lojaFramesManifestoMobile,paintTarget:document.querySelector('.store-stage'),paintClass:'has-frame'});

 const initializeTour=tour.initialize.bind(tour);
 tour.initialize=function(){if(tourViewport.matches)return;initializeTour();};
 const tourStill={
  manifest:{total:64},drawn:0,failed:new Set(),cache:new Set(Array.from({length:64},(_,i)=>i)),
  reset(){this.drawn=0;this.setProgress(0);},
  setProgress(progress){
   const p=clamp(progress);this.drawn=Math.round(p*63);
   const zoom=1+.05*p;
   tourPoster.style.transform='translate3d('+(-.35*p).toFixed(3)+'%,'+(.25*p).toFixed(3)+'%,0) scale('+zoom.toFixed(5)+')';
  }
 };
 const tourCue=document.createElement('div');
 tourCue.className='tour-scroll-cue';tourCue.setAttribute('aria-hidden','true');
 tourCue.innerHTML='<span>DESLIZE PARA CONTINUAR</span><span class="tour-cue-track"><i></i></span>';
 const tourCueLabel=tourCue.querySelector('span');
 tourPoster.addEventListener('error',()=>{store.classList.add('frames-unavailable');syncTour();},{once:true});
 queueMicrotask(syncTour);
 const opening=new FrameSequence({section:hero,canvas:document.querySelector('#hero-canvas'),url:cfg.heroFramesManifesto,mobileUrl:hero.classList.contains('native-mobile')?'assets/ram-mobile-native/mobile-web.json':cfg.heroFramesManifestoMobile,paintTarget:hero,paintClass:'has-hero-frame'});
 let previousStoryFrame=-2;
 function update(now){
  raf=0;
  const dt=clamp(now-lastUpdate,1,32);
  lastUpdate=now;

  if(store.classList.contains('frames-unavailable')&&store.classList.contains('tour-chapters'))syncTour();
  const editorial=editorialStore();
  const hp=reduced.matches?1:scrollProgress(hero),sp=reduced.matches||editorial?0:scrollProgress(store);
  const fallback=hero.classList.contains('frames-unavailable');
  if(fallback!==posterFallback){posterFallback=fallback;if(mobilePoster)mobilePoster.srcset=fallback?(cfg.heroPosterMobileFinal||'assets/hero-entrega2/poster-mobile.webp'):initialMobilePoster;if(posterImage)posterImage.src=fallback?'assets/hero-entrega2/poster-desktop.webp':initialDesktopPoster;}
  if(nativeHero()&&!reduced.matches){
   const error=hp-heroProgress;
   const timeConstant=57-24*smooth(.035,.21,Math.abs(error));
   const response=1-Math.exp(-dt/timeConstant);
   heroProgress+=error*response;
  }else heroProgress+=(hp-heroProgress)*(mobile.matches?.24:1-Math.exp(-dt/43));
  storeProgress+=(sp-storeProgress)*.3;
  if(Math.abs(hp-heroProgress)<.001)heroProgress=hp;if(Math.abs(sp-storeProgress)<.001)storeProgress=sp;
  hero.style.setProperty('--progress',heroProgress.toFixed(5));hero.style.setProperty('--light',smooth(.06,.75,heroProgress).toFixed(5));hero.style.setProperty('--bridge','0');
  const videoProgress=clamp(heroProgress/.94);
  let filmPending=false;
  if(filmActive()&&filmClock){
   const film=filmClock.advance(dt,opening);
   filmPending=film.pending&&!hero.classList.contains('frames-unavailable');

   opening.setProgress(film.progress,film.prefetch??film.progress);
  }else opening.setProgress(videoProgress,clamp(hp/.94));
  const visualProgress=!opening.layered&&opening.manifest&&opening.drawn>=0?opening.drawn/(opening.manifest.total-1):videoProgress;
  const fadeProgress=filmActive()?visualProgress:heroProgress;
  const blackout=editorial?.32*smooth(.94,1,fadeProgress):smooth(.95,.975,heroProgress);
  hero.style.setProperty('--hero-black','0'); if(innerWidth<=760)window.paintEntregas?.();
  if(!filmActive()||!mobile.matches||previousStoryFrame!==opening.drawn||fallback){
   previousStoryFrame=opening.drawn;
   const record=filmActive()&&mobile.matches?window.ramMobileRuntime.record:null;
   const started=record?performance.now():0;
   hero.dataset.scene=String(paintStory(heroScenes,visualProgress,opening.manifest?.acts||[0,.25,.5,.8125,1],true,hero.classList.contains('frames-unavailable'))+1);
   record?.('story',{frame:opening.drawn,scene:Number(hero.dataset.scene),ms:performance.now()-started});
  }
  if(editorial){
   if(storeScenes.some(scene=>scene.inert))paintStory(storeScenes,0,[0,.22,.5,.82,1],true,true);
   store.style.removeProperty('--store-lift');
   store.style.removeProperty('--store-enter');
   if(filmPending||Math.abs(hp-heroProgress)>.001)schedule();
   return;
  }
  store.style.setProperty('--store-progress',storeProgress.toFixed(5));store.style.setProperty('--arrival',String(reduced.matches?1:smooth(0,.82,1-store.getBoundingClientRect().top/innerHeight)));if(!tourActive())store.dataset.chapter=String(paintStory(storeScenes,storeProgress,[0,.22,.5,.82,1],true,store.classList.contains('frames-unavailable'))+1);

  if(tourActive()){
   tourStill.setProgress(storeProgress);
   const activeChapter=Math.min(storeScenes.length-1,Math.floor(sp*storeScenes.length));
   tourCue.style.setProperty('--tour-progress',String((activeChapter+1)*25)+'%');
   tourCueLabel.textContent=activeChapter===3?'ÚLTIMA CENA':'DESLIZE PARA CONTINUAR';
   storeScenes.forEach((scene,index)=>{
    const active=index===activeChapter;
    scene.style.opacity=active?'1':'0';
    scene.style.transform=active?'translateY(0)':'translateY(12px)';
    scene.classList.toggle('is-active',active);
    scene.setAttribute('aria-hidden',String(!active));
    scene.inert=!active;
   });
   store.dataset.chapter=String(activeChapter+1);
  }else{
   tour.setProgress(storeProgress);
   if(innerWidth>760)window.paintEntregas?.();
  }
  const storeTop=store.getBoundingClientRect().top;
  const bridge=false;
  store.style.setProperty('--store-lift',`${bridge&&storeTop>0&&storeTop<innerHeight?-storeTop:0}px`);
  store.style.setProperty('--store-enter',String(!bridge||storeTop<=0?1:smooth(.975,1,heroProgress)));
  if(filmPending||Math.abs(hp-heroProgress)>.001||Math.abs(sp-storeProgress)>.001)schedule();
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(update);}
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{tour.resize();opening.resize();schedule();},{passive:true});
 const reset=()=>{tour.reset();tourStill.reset();opening.reset();schedule();};mobile.addEventListener('change',reset);reduced.addEventListener('change',reset);
 if('ResizeObserver'in window)new ResizeObserver(()=>{if(mobile.matches&&opening.manifest?.variants.mobile?.fit==='native-portrait'){opening.resize();schedule();}}).observe(opening.canvas);
 window.Cinema={progressToFrame:frameAt,storyState,observeCard:()=>{}};
 schedule();
})();
