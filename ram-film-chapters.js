/* C: a intenção seleciona um capítulo; o relógio só percorre o trecho aceito. */
(() => {
 const touchThreshold = 24;
 const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
 const interactive = 'a,button,input,select,textarea,[contenteditable],[role=button]';

 window.createRamChapterController = (hero, active, schedule, {
  stage = hero.querySelector('.stage'), anchors = [0, .31, .57, .91],
  onFailure = () => {},
 } = {}) => {
  let chapter = 0;
  let transition = null;
  const queue = [];
  let wasBelow = false;
  let touch = null;
  let wheel = null;
  let ownedKey = null;
  let lastFrame = 0;
  let blocked = false;
  const diagnostic = window.ramMobileRuntime?.record;
  const plannedChapter = () => queue[queue.length - 1] ?? transition?.to ?? chapter;

  function available() {
   const top = stage.getBoundingClientRect().top;
   // Rubber-band e barra din?mica n?o representam uma nova inten??o.
   // A toler?ncia extra s? vale no come?o do documento.
   const aligned = Math.abs(top) <= 4 || (window.scrollY <= 1 && top >= 0 && top < 48);
   return !blocked && active() && !document.hidden && !hero.classList.contains('frames-unavailable')
    && aligned;
  }

  function canMove(direction) {
   const planned = plannedChapter();
   if (planned + direction < 0 || planned + direction >= anchors.length) {
    return Boolean(transition || queue.length);
   }
   return true;
  }

  function commit(direction, input) {
   const from = plannedChapter();
   const to = from + direction;
   if (to < 0 || to >= anchors.length || queue.length >= 3) return;
   queue.push(to);
   diagnostic?.('intent',{from:from+1,to:to+1,direction,input});
   hero.dispatchEvent(new CustomEvent('ram-chapter-intent', {detail:{from:from + 1, to:to + 1, input}}));
   schedule();
  }

  function startTouch(event) {
   touch = null;
   if (!available() || event.touches.length !== 1 || !stage.contains(event.target)
    || event.target.closest?.(interactive)) return;
   const finger = event.changedTouches[0];
   touch = {id:finger.identifier,x:finger.clientX,y:finger.clientY,owned:null,committed:false};
  }

  function moveTouch(event) {
   if (blocked || !touch || event.touches.length !== 1) {touch = null;return;}
   const finger = Array.from(event.touches).find(point => point.identifier === touch.id);
   if (!finger) return;
   const dx = finger.clientX - touch.x, dy = touch.y - finger.clientY;
   if (touch.owned === null && (dx || dy)) {
    touch.owned = Math.abs(dy) > Math.abs(dx) && available() && canMove(Math.sign(dy));
   }
   if (!touch.owned) return;
   if (!event.cancelable) {
    diagnostic?.('touch-native',{reason:'non-cancelable'});
    touch = null;
    return;
   }
   event.preventDefault();
   if (!touch.committed && Math.abs(dy) >= touchThreshold) {
    touch.committed = true;
    commit(Math.sign(dy), 'touch');
   }
  }

  function endTouch(event) {
   if (touch && Array.from(event.changedTouches).some(point => point.identifier === touch.id)) touch = null;
  }

  function onWheel(event) {
   if (blocked || event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
   const now = performance.now();
   const value = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
   const size = Math.abs(value), direction = Math.sign(value);
   const notch = event.deltaMode !== 0 || size >= 90 && Number.isInteger(value);
   const gap = wheel ? now - wheel.at : Infinity;
   const newBurst = !wheel || gap > (wheel.notch ? 125 : 175);
   const turn = wheel && direction !== wheel.direction;
   if (wheel && !newBurst) {
    if (turn && size >= 6) {
     wheel.opposite += size;
     wheel.oppositeCount++;
    } else {
     wheel.opposite = 0;
     wheel.oppositeCount = 0;
    }
    if (!turn && size < wheel.peak * .25) wheel.tail = true;
    if (!turn && wheel.tail && size >= Math.max(8,wheel.size * 1.35)) wheel.rising++;
    else wheel.rising = 0;
   }
   const deliberateTurn = wheel && turn && (wheel.oppositeCount >= 2 && wheel.opposite >= 22 && size >= 8 || notch && gap > 55);
   const newPush = wheel && !turn && wheel.rising >= 2;
   if (newBurst || deliberateTurn || newPush) {
    if (!available() || !stage.contains(event.target) || !event.cancelable) {
     wheel = {direction,notch,at:now,size,peak:size,owned:false,opposite:0,oppositeCount:0,rising:0,tail:false};
     return;
    }
    wheel = {direction,notch,at:now,size,peak:size,owned:canMove(direction),
     opposite:0,oppositeCount:0,rising:0,tail:false,amount:0,committed:false};
   }
   wheel.at = now;
   wheel.size = size;
   wheel.peak = Math.max(size,wheel.peak);
   if (!wheel.owned || !event.cancelable) return;
   event.preventDefault();
   if (!wheel.committed && direction === wheel.direction) {
    wheel.amount += size;
    if (wheel.amount >= 22) {
     wheel.committed = true;
     commit(direction, notch ? 'wheel' : 'trackpad');
    }
   }
  }

  stage.addEventListener('touchstart',startTouch,{passive:true});
  stage.addEventListener('touchmove',moveTouch,{passive:false});
  stage.addEventListener('touchend',endTouch,{passive:true});
  stage.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
  addEventListener('wheel',onWheel,{passive:false});
  addEventListener('keydown', event => {
   const direction = ['ArrowDown','PageDown'].includes(event.key) ? 1 :
    ['ArrowUp','PageUp'].includes(event.key) ? -1 : event.key === ' ' ? (event.shiftKey ? -1 : 1) : 0;
   if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.(interactive)) return;
   if (event.repeat && ownedKey === event.code) {event.preventDefault();return;}
   if (event.repeat || !available() || !canMove(direction)) return;
   ownedKey = event.code;
   event.preventDefault();
   commit(direction,'keyboard');
  });
  addEventListener('keyup',event=>{if(ownedKey === event.code)ownedKey=null;});
  addEventListener('blur',()=>{ownedKey=null;touch=null;wheel=null;});

  return {
   advance(dt, sequence) {
    const last = (sequence.manifest?.total ?? 160) - 1;
    const frame = act => Math.round(anchors[act] * last);
    const rect = hero.getBoundingClientRect();
    if (rect.bottom <= 0) {
     if (!wasBelow) {chapter = anchors.length - 1; transition = null; queue.length = 0;}
     wasBelow = true;
     lastFrame = frame(chapter);
     return {progress:lastFrame / last,pending:false};
    }
    if (wasBelow) {wasBelow = false;chapter = anchors.length - 1;}
    if (rect.top >= innerHeight || document.hidden) return {progress:lastFrame / last,pending:false};
    if (blocked) return {progress:lastFrame / last,pending:false};
    const now = performance.now();
    if (!transition && queue.length) {
     transition = {to:queue.shift(),credit:0,lastPaint:now};
     diagnostic?.('transition-start',{from:chapter+1,to:transition.to+1,direction:Math.sign(transition.to-chapter)});
    }
    let shown = sequence.drawn;
    if (transition && shown >= 0 && shown !== lastFrame) transition.lastPaint = now;
    if (transition && (now - transition.lastPaint > 4500 ||
     sequence.failed.has(shown < 0 ? lastFrame : shown + Math.sign(frame(transition.to) - shown)))) {
     // Uma falha de m?dia libera a p?gina e mant?m a ?ltima imagem utiliz?vel.
     diagnostic?.('transition-abort',{chapter:chapter+1,to:transition.to+1,shown});
     blocked = true;
     transition = null;
     queue.length = 0;
     onFailure();
     return {progress:lastFrame / last,pending:false};
    }
    if (shown < 0) return {progress:lastFrame / last,pending:Boolean(transition)};
    lastFrame = shown;
    if (transition && shown === frame(transition.to)) {
     diagnostic?.('transition-end',{from:chapter+1,to:transition.to+1,shown});
     chapter = transition.to;
     transition = null;
    }
    const settled = String(chapter + 1);
    if (hero.dataset.chapterSettled !== settled) hero.dataset.chapterSettled = settled;
    if (!transition) return {progress:frame(chapter) / last,pending:queue.length > 0};
    const end = frame(transition.to);
    const direction = Math.sign(end - shown);
    const next = shown + direction;
    transition.credit = Math.min(1.5, transition.credit + dt * .032);
    if (transition.credit >= 1 && !sequence.cache.has(next)) {
     diagnostic?.('repeat',{chapter:chapter+1,to:transition.to+1,next,failed:sequence.failed.has(next),
      ...window.ramMobileRuntime.snap(sequence)});
    }
    if (transition.credit >= 1 && sequence.cache.has(next)) {
     transition.credit -= 1;
     shown = next;
    }
    const prefetch = shown + direction * Math.min(4,Math.abs(end - shown));
    return {progress:shown / last,prefetch:clamp(prefetch,0,last) / last,pending:true};
   },
  };
 };
})();
