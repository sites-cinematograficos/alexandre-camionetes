(() => {const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;const stage = document.querySelector('#inicio .stage');
  const gallery = document.querySelector('#entregas');
  const mural = document.querySelector('.mural');
  const photos = [...mural.querySelectorAll('.foto')];
  const hose = document.querySelector('#trajeto-diesel');
  const nozzle = document.querySelector('.ponteira');
  const distance = hose.getTotalLength();
  const targets = [[89,237],[310,305],[90,386],[298,474],[101,552]];
  const closest = targets.map(() => ({error:Infinity,fraction:0}));
  for (let step=0; step<=240; step++) {
    const fraction = step/240;
    const point = hose.getPointAtLength(distance*fraction);
    targets.forEach(([x,y],index) => {
      const error = (point.x-x)**2+(point.y-y)**2;
      if (error<closest[index].error) closest[index] = {error,fraction};
    });
  }
  const gates = closest.map(point => point.fraction);
  const clamp = value => Math.min(1,Math.max(0,value));
  function compose(){
    if (reduced) return;
    const height = stage.clientHeight;
    if (innerWidth <= 760) {
      const bounds = mural.getBoundingClientRect();
      const start = bounds.top + scrollY - height*.62;
      const end = Math.min(bounds.top + scrollY + bounds.height - height*.83,
        document.documentElement.scrollHeight - innerHeight);
      const amount = clamp((scrollY-start)/Math.max(1,end-start));
      mural.style.setProperty('--falta',1-amount);
      mural.style.setProperty('--ponteira',clamp(amount/.025));
      const tip = hose.getPointAtLength(distance*amount);
      const before = hose.getPointAtLength(distance*Math.max(0,amount-.006));
      const after = hose.getPointAtLength(distance*Math.min(1,amount+.006));
      const angle = Math.atan2(after.y-before.y,after.x-before.x)*180/Math.PI;
      nozzle.setAttribute('transform',`translate(${tip.x} ${tip.y}) rotate(${angle})`);
      photos.forEach((photo,index)=>{
        const reveal = clamp((amount-gates[index]+.03)/.075);
        photo.style.setProperty('--entrada',reveal*reveal*(3-2*reveal));
        photo.style.removeProperty('--subida');
      });
      return;
    }
    const top = gallery.getBoundingClientRect().top / height;
    photos.forEach((photo,index)=>{
      const start = .88 - index*.13;
      const t = clamp((start-top)/.23);
      const eased = t*t*(3-2*t);
      photo.style.setProperty('--entrada',eased);
      photo.style.setProperty('--subida',`${(1-eased)*24}px`);
    });
  }
const mobileEmenda = matchMedia('(max-width:760px) and (orientation:portrait)');
const estrada = document.createElement('canvas');
estrada.className = 'emenda-desktop emenda-estrada';
estrada.setAttribute('aria-hidden', 'true');
gallery.prepend(estrada);
const imagemEstrada = new Image();

function pintarEstrada() {
  if (!mobileEmenda.matches || !imagemEstrada.naturalWidth) return;
  const largura = estrada.clientWidth;
  const altura = estrada.clientHeight;
  if (!largura || !altura) return;
  const escala = Math.min(devicePixelRatio || 1, 2);
  estrada.width = Math.round(largura * escala);
  estrada.height = Math.round(altura * escala);
  const ctx = estrada.getContext('2d');
  const larguraReal = estrada.width;
  const alturaReal = estrada.height;
  const sobreposicao = (gallery.getBoundingClientRect().top - estrada.getBoundingClientRect().top) / altura;
  ctx.drawImage(imagemEstrada, 0, 0, larguraReal, larguraReal * imagemEstrada.naturalHeight / imagemEstrada.naturalWidth);
  ctx.globalCompositeOperation = 'destination-in';
  const degradê = ctx.createLinearGradient(0, 0, 0, alturaReal);
  degradê.addColorStop(0, 'rgba(0,0,0,0)');
  degradê.addColorStop(sobreposicao * .45, 'rgba(0,0,0,.35)');
  degradê.addColorStop(sobreposicao, '#000');
  degradê.addColorStop(.44, '#000');
  degradê.addColorStop(.64, 'rgba(0,0,0,.62)');
  degradê.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = degradê;
  ctx.fillRect(0, 0, larguraReal, alturaReal);
}

function prepararEstrada() {
  if (!mobileEmenda.matches) return;
  if (!imagemEstrada.src) imagemEstrada.src = '_previa/estrada-diesel-mobile-v2.webp';
  pintarEstrada();
}

imagemEstrada.addEventListener('load', pintarEstrada);
mobileEmenda.addEventListener('change', prepararEstrada);
new ResizeObserver(pintarEstrada).observe(estrada);
prepararEstrada();
const tourCanvas = document.querySelector('#store-canvas');
const tourStage = tourCanvas.closest('.store-stage');
const ceu = document.createElement('canvas');
ceu.className = 'emenda-desktop emenda-ceu';
ceu.setAttribute('aria-hidden', 'true');
gallery.prepend(ceu);
const faixasPintadas = new WeakMap();
const tonsDoCeu = document.createElement('canvas');
tonsDoCeu.width = 20;
tonsDoCeu.height = 1;
const entradaDoCeu = document.createElement('canvas');

function pintarCeu(destino, origem, quadro) {
  if (!origem.clientHeight || !origem.height || !destino.clientHeight) return;
  const altura = Math.min(origem.height, Math.round(destino.clientHeight * origem.height / origem.clientHeight));
  const largura = origem.width;
  if (!altura || !largura) return;
  const sobreposicao = Math.round((destino.getBoundingClientRect().bottom - gallery.getBoundingClientRect().bottom)
    * altura / destino.clientHeight);
  if (sobreposicao < 1 || sobreposicao >= altura) return;
  const chave = [quadro, largura, altura, sobreposicao].join(':');
  if (faixasPintadas.get(destino) === chave) return;
  destino.width = largura;
  destino.height = altura;
  const ctx = destino.getContext('2d');
  const tons = tonsDoCeu.getContext('2d');
  tons.imageSmoothingQuality = 'high';
  tons.drawImage(origem, 0, 0, largura, Math.max(1, Math.round(sobreposicao * .24)), 0, 0, tonsDoCeu.width, 1);
  ctx.drawImage(tonsDoCeu, 0, 0, largura, altura);

  const alturaNuvens = Math.min(altura - sobreposicao, Math.round(sobreposicao * 2.6));
  entradaDoCeu.width = largura;
  entradaDoCeu.height = alturaNuvens;
  const nuvens = entradaDoCeu.getContext('2d');
  const amostra = Math.max(1, Math.round(sobreposicao * .8));
  nuvens.drawImage(origem, 0, 0, largura, amostra, 0, 0, largura, alturaNuvens);
  nuvens.globalCompositeOperation = 'destination-in';
  const nevoa = nuvens.createLinearGradient(0, 0, 0, alturaNuvens);
  nevoa.addColorStop(0, 'transparent');
  nevoa.addColorStop(.35, '#0005');
  nevoa.addColorStop(.7, '#0008');
  nevoa.addColorStop(1, 'transparent');
  nuvens.fillStyle = nevoa;
  nuvens.fillRect(0, 0, largura, alturaNuvens);
  ctx.drawImage(entradaDoCeu, 0, altura - sobreposicao - alturaNuvens);

  // As nuvens aparecem antes da borda e atravessam a divisão na escala original.
  const antecipacao = Math.round(sobreposicao * .72);
  const alturaEntrada = antecipacao + sobreposicao;
  entradaDoCeu.width = largura;
  entradaDoCeu.height = alturaEntrada;
  const entrada = entradaDoCeu.getContext('2d');
  entrada.drawImage(origem, 0, 0, largura, alturaEntrada, 0, 0, largura, alturaEntrada);
  entrada.globalCompositeOperation = 'destination-in';
  const mascara = entrada.createLinearGradient(0, 0, 0, alturaEntrada);
  mascara.addColorStop(0, 'transparent');
  mascara.addColorStop(.3, '#000a');
  mascara.addColorStop(.52, '#000');
  mascara.addColorStop(.74, 'transparent');
  mascara.addColorStop(1, 'transparent');
  entrada.fillStyle = mascara;
  entrada.fillRect(0, 0, largura, alturaEntrada);
  ctx.drawImage(entradaDoCeu, 0, altura - alturaEntrada);
  if (String(quadro).startsWith('mobile:')) {
    ctx.globalCompositeOperation = 'destination-in';
    const divisao = 1 - sobreposicao / altura;
    const mascaraMobile = ctx.createLinearGradient(0, 0, 0, altura);
    mascaraMobile.addColorStop(0, 'rgba(0,0,0,0)');
    mascaraMobile.addColorStop(divisao * .65, 'rgba(0,0,0,.33)');
    // Cubra a troca de fundo na divisao e suavize a saida sobre a fachada.
    mascaraMobile.addColorStop(divisao, 'rgba(0,0,0,1)');
    mascaraMobile.addColorStop(divisao + (1 - divisao) * .55, 'rgba(0,0,0,.45)');
    mascaraMobile.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mascaraMobile;
    ctx.fillRect(0, 0, largura, altura);
    ctx.globalCompositeOperation = 'source-over';
  }
  faixasPintadas.set(destino, chave);
  destino.classList.add('pintada');
}

function atualizarEmenda() {
  if (innerWidth > 760 && tourStage.classList.contains('has-frame')) {
    pintarCeu(ceu, tourCanvas, tourStage.parentElement.dataset.frameIndex);
  }
}

window.paintTourSeam = () => {
  if (mobileEmenda.matches && tourStage.classList.contains('has-frame') &&
      tourStage.parentElement.dataset.frameIndex === '0') pintarCeu(ceu, tourCanvas, 'mobile:0');
};
window.paintEntregas = () => { compose(); atualizarEmenda(); }; window.paintEntregas();})();
