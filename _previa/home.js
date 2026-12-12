/* Conteúdo pendente: só recebe arquivos e textos fornecidos/validados. */
(() => {
 const cfg=window.SITE_CONFIG||{};
 const mobileCinema=matchMedia('(max-width:900px), (max-width:1024px) and (max-height:600px)');
 const videoFile=()=>mobileCinema.matches&&localFile(cfg.tiagoVideoMobile)?cfg.tiagoVideoMobile:cfg.tiagoVideo;
 const coverFile=()=>mobileCinema.matches&&localFile(cfg.tiagoCapaMobile)?cfg.tiagoCapaMobile:cfg.tiagoCapa;
 const localFile=value=>typeof value==='string'&&/^assets\/[a-zA-Z0-9_./-]+$/.test(value)&&!value.includes('..');
 if(cfg.modoRevisao!==true)document.querySelectorAll('.review-only').forEach(el=>el.hidden=true);
 if(cfg.modoRevisao!==true&&!localFile(cfg.tiagoVideo))document.querySelector('#tiago-play').hidden=true;
 if(localFile(cfg.logoArquivo))document.querySelectorAll('.brand').forEach(brand=>{
  const image=brand.querySelector('.brand-file');if(!image)return;
  const type=brand.querySelector('.brand-type');
  image.onerror=()=>{image.hidden=true;if(type)type.hidden=false;};
  if(image.getAttribute('src')!==cfg.logoArquivo)image.src=cfg.logoArquivo;
  image.hidden=false;
  if(type)type.hidden=true;
 });
 const setCover=()=>{if(localFile(coverFile())){const cover=document.querySelector('#tiago-cover');cover.hidden=false;cover.onerror=()=>cover.hidden=true;cover.onload=()=>cover.hidden=false;cover.src=coverFile();}};
 setCover();mobileCinema.addEventListener('change',setCover);
 const dialog=document.querySelector('#tiago-dialog');const video=document.querySelector('#tiago-video');
 document.querySelector('#tiago-play').onclick=()=>{
  if(localFile(videoFile())){
   document.querySelector('#tiago-pending').hidden=true;video.hidden=false;
   if(video.getAttribute('src')!==videoFile())video.src=videoFile();
   if(localFile(coverFile()))video.poster=coverFile();
   dialog.showModal();document.body.classList.add('modal-open');video.play().catch(()=>{});
  }else{dialog.showModal();document.body.classList.add('modal-open');}
 };
 document.querySelector('#tiago-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{video.pause();document.body.classList.remove('modal-open');document.querySelector('#tiago-play').focus();});
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
})();
