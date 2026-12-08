'use strict';
const $=(s,r=document)=>r.querySelector(s),config=window.SITE_CONFIG||{},reduced=matchMedia('(prefers-reduced-motion: reduce)');
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}),num=new Intl.NumberFormat('pt-BR');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validPhoto=p=>typeof p==='string'&&/^assets\/estoque\/[a-zA-Z0-9_/-]+\.(webp|png|jpe?g)$/.test(p);
const ready=()=>config.whatsappConfirmado===true&&/^55\d{10,11}$/.test(config.whatsapp||'');
let contactOpener;const contactDialog=$('#contact-dialog');
function contact(message,opener){if(ready()){window.open(`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');return;}contactOpener=opener;$('#contact-message').value=message;$('#copy-status').textContent='';contactDialog.showModal();document.body.classList.add('modal-open');}
 document.addEventListener('click',e=>{const b=e.target.closest('.contact-action');if(b)contact(b.dataset.assunto,b);});
$('#contact-close').onclick=()=>contactDialog.close();contactDialog.addEventListener('close',()=>{document.body.classList.remove('modal-open');contactOpener?.focus();});
$('#copy-message').onclick=async()=>{try{await navigator.clipboard.writeText($('#contact-message').value);$('#copy-status').textContent='Mensagem copiada.';}catch{$('#contact-message').select();$('#copy-status').textContent='Selecione e copie a mensagem com Ctrl+C.';}};
if(ready()&&$('#contact-status'))$('#contact-status').textContent='WhatsApp oficial: +55 (53) 3312-4707.';$('#year').textContent=new Date().getFullYear();
const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}),{threshold:.08}):null;
function reveal(){document.querySelectorAll('.reveal:not(.visible)').forEach(el=>observer?observer.observe(el):el.classList.add('visible'));}if(observer)document.documentElement.classList.add('js');reveal();
const gallery=$('#gallery');let unit,index=0,opener;
const galleryZoom=$('#gallery-zoom'),galleryImage=$('#gallery-image');
const desktopGallery=matchMedia('(min-width:1000px)');
function setGalleryFullscreen(expanded){
 if(!galleryZoom)return;
 gallery.classList.toggle('gallery-fullscreen',expanded);
 galleryZoom.setAttribute('aria-pressed',String(expanded));
 galleryZoom.textContent=expanded?'Voltar à ficha':'Ver em tela cheia ↗';
}
function galleryPhotoSource(p){
 const full=gallery.classList.contains('gallery-fullscreen')&&validPhoto(p.telaCheia);
 galleryImage.onerror=full?()=>{galleryImage.onerror=null;galleryImage.src=p.src;}:null;
 galleryImage.src=full?p.telaCheia:p.src;
}
function toggleGalleryFullscreen(){
 if(!unit?.fotos.length)return;
 setGalleryFullscreen(!gallery.classList.contains('gallery-fullscreen'));
 galleryPhotoSource(unit.fotos[index]);
 galleryZoom?.focus({preventScroll:true});
}
galleryZoom?.addEventListener('click',toggleGalleryFullscreen);
galleryImage?.addEventListener('click',()=>{if(desktopGallery.matches)toggleGalleryFullscreen();});
gallery.addEventListener('cancel',event=>{if(gallery.classList.contains('gallery-fullscreen')){event.preventDefault();toggleGalleryFullscreen();}});
desktopGallery.addEventListener('change',()=>{if(!desktopGallery.matches&&gallery.classList.contains('gallery-fullscreen'))toggleGalleryFullscreen();});
function photo(){const p=unit.fotos[index];galleryPhotoSource(p);galleryImage.alt=p.alt;galleryImage.classList.remove('switching');if(!reduced.matches&&typeof galleryImage.animate==='function')galleryImage.animate([{opacity:.25},{opacity:1}],{duration:260,easing:'ease-out'});$('#gallery-counter').textContent=`${index+1} / ${unit.fotos.length}`;$('#gallery-thumbs').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));}
function showGallery(u,o){
 unit=u;index=0;opener=o;
 setGalleryFullscreen(false);
 $('#gallery-title').textContent=[u.marca,u.modelo,u.versao].filter(Boolean).join(' ')+' · '+u.id;
 const thumbs=$('#gallery-thumbs');thumbs.replaceChildren();
 u.fotos.forEach((p,i)=>{
  const button=document.createElement('button');button.setAttribute('aria-label',`Ver foto ${i+1}`);
  const img=document.createElement('img');img.src=p.pequena;img.alt='';img.loading='lazy';
  button.append(img);button.onclick=()=>{index=i;photo();};thumbs.append(button);
 });
 const image=$('#gallery-image');
 gallery.classList.toggle('gallery-without-photos',!u.fotos.length);
 if(u.fotos.length)photo();else{image.removeAttribute('src');image.alt='';}
 $('#vehicle-details')?.replaceChildren(...Array.from(o.closest('.vehicle').querySelectorAll('.specs, .price, .price-note, .vehicle-info > .pending, .vehicle-info > details'),field=>field.cloneNode(true)));
 gallery.showModal();document.body.classList.add('modal-open');
}
function step(n){if(!unit?.fotos.length)return;index=(index+n+unit.fotos.length)%unit.fotos.length;photo();}$('#gallery-prev').onclick=()=>step(-1);$('#gallery-next').onclick=()=>step(1);$('#gallery-close').onclick=()=>gallery.close();$('#gallery-contact').onclick=()=>{const selected=unit;gallery.close();contact(`Olá! Tenho interesse na ${selected.marca} ${selected.modelo} ${selected.versao||''}, ano ${selected.ano||'a confirmar'}, unidade ${selected.id}. Poderiam confirmar disponibilidade, preço e detalhes?`,opener);};gallery.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();step(1);}if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}});gallery.addEventListener('close',()=>{document.body.classList.remove('modal-open');opener?.focus({preventScroll:true});});
[gallery,contactDialog].forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));

function setupStockFilters(units,grid){
 const search=$('#stock-search'),models=$('#stock-model'),clear=$('#stock-clear');if(!search||!models)return;
 const option=document.createElement('option');option.value='';option.textContent='Todos os modelos';models.replaceChildren();models.append(option);
 [...new Set(units.map(u=>u.modelo))].forEach(model=>{const item=document.createElement('option');item.value=model;item.textContent=model;models.append(item);});
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function apply(){let visible=0;[...grid.children].forEach((card,index)=>{const u=units[index];const match=(!models.value||u.modelo===models.value)&&normalize(`${u.marca} ${u.modelo} ${u.versao} ${u.ano} ${u.id}`).includes(normalize(search.value));card.hidden=!match;if(match)visible++;});$('#stock-count').textContent=`${visible} DE ${units.length} UNIDADES`;}
 search.addEventListener('input',apply);models.addEventListener('change',apply);if(clear)clear.onclick=()=>{search.value='';models.value='';apply();};apply();
}

async function loadStock(){const grid=$('#stock-grid');if(!grid)return;try{const res=await fetch('dados/estoque.json',{cache:'no-cache'});if(!res.ok)throw Error('estoque');const data=await res.json();if(!Array.isArray(data))throw Error('formato');const units=data.filter(u=>['selecionada','disponivel'].includes(u.status));$('#stock-count').textContent=`${String(units.length).padStart(2,'0')} UNIDADES NA SELEÇÃO`;if(!units.length){grid.textContent='Nenhuma unidade na seleção neste momento. Consulte as próximas opções.';return;}
for(const u of units){u.fotos=(u.fotos||[]).filter(p=>validPhoto(p.src)&&validPhoto(p.pequena));const card=document.createElement('article');card.className='vehicle reveal';card.id=String(u.id);const specs=[['Ano',u.ano||'A confirmar'],['Quilometragem',u.quilometragem==null?'A confirmar':`${num.format(u.quilometragem)} km`],['Combustível',u.combustivel||'A confirmar'],['Câmbio',u.cambio||'A confirmar'],['Tração',u.tracao||'A confirmar'],['Motor',u.motor||'A confirmar']];const message=`Olá! Tenho interesse na ${u.marca} ${u.modelo} ${u.versao||''}, ano ${u.ano||'a confirmar'}, unidade ${u.id}. Poderiam confirmar disponibilidade, preço e detalhes?`;
card.innerHTML=`<button class="vehicle-photo" aria-label="Abrir galeria de ${esc(u.modelo)} ${esc(u.versao)}">${u.fotos.length?`<img src="${esc(u.fotos[0].pequena)}" srcset="${esc(u.fotos[0].pequena)} 480w, ${esc(u.fotos[0].src)} 1000w" sizes="(max-width:700px) 88vw, 48vw" alt="${esc(u.fotos[0].alt)}" width="800" height="1000" loading="lazy" decoding="async"><span class="photo-count">↗ ${u.fotos.length} fotos</span>`:'<span>Fotografias em preparação</span>'}</button><div class="vehicle-info"><div class="vehicle-top"><span>${esc(u.marca)}</span><span>${esc(u.id)}</span></div><h3>${esc(u.modelo)} <span class="vehicle-version">${esc(u.versao)}</span></h3><dl class="specs">${specs.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="price">${esc(u.precoLabel||(typeof u.preco==='number'?money.format(u.preco):'Preço a consultar'))}</p><span class="price-note">${esc(u.precoNota||'Preço informado · sujeito à confirmação')}</span><p class="pending">${u.disponibilidadeConfirmada===true?'Consulte as condições da unidade.':'Disponibilidade a confirmar.'}</p><button class="button interest">Tenho interesse ↗</button><details><summary>Informações da unidade</summary><p>Conforme documento fornecido pelo cliente:</p><ul>${(u.detalhes||[]).map(d=>`<li>${esc(d)}</li>`).join('')}</ul>${u.pendencias?.length?`<p class="pending">${u.pendencias.map(esc).join(' · ')}</p>`:''}</details></div>`;
$('.vehicle-photo',card).disabled=!u.fotos.length;$('.vehicle-photo',card).onclick=e=>showGallery(u,e.currentTarget);$('.interest',card).onclick=e=>contact(message,e.currentTarget);
const detailsButton=document.createElement('button');detailsButton.type='button';detailsButton.className='stock-details-button';detailsButton.textContent='Ver camionete ↗';detailsButton.setAttribute('aria-label',`Ver camionete ${u.modelo} ${u.versao || ''}`.trim());detailsButton.onclick=()=>showGallery(u,detailsButton);$('.vehicle-info',card).append(detailsButton);
card.style.setProperty('--order',String(grid.children.length));grid.append(card);window.Cinema?.observeCard(card);}setupStockFilters(units,grid);reveal();const anchor=window.location?.hash?.slice(1);if(anchor){const target=document.getElementById(decodeURIComponent(anchor));if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'center',behavior:'instant'}));}}catch{$('#stock-count').textContent='Seleção indisponível';grid.innerHTML='<p>Não foi possível carregar o estoque. Abra o site por um servidor local e confira o arquivo de dados. <button id="retry" class="button outline">Tentar novamente</button></p>';$('#retry').onclick=()=>{grid.replaceChildren();loadStock();};}}
if($('#stock-grid'))loadStock();


let touchStart=null;
$('#gallery-image').addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchStart=e.clientX;});
$('#gallery-image').addEventListener('pointerup',e=>{if(touchStart!==null&&Math.abs(e.clientX-touchStart)>45)step(e.clientX<touchStart?1:-1);touchStart=null;});
$('#gallery-image').addEventListener('pointercancel',()=>{touchStart=null;});

