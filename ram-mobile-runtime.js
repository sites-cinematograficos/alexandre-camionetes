(() => {
 const limit = 12;
 const decodedBytes = 540 * 960 * 4;
 const debug = new URLSearchParams(location.search).get('diagnostico') === '1';
 const events = [];
 const record = debug ? (type, fields = {}) => {
  if (events.length >= 4000) events.splice(0, 400);
  events.push({type,t:Math.round(performance.now()),...fields});
 } : null;

 function order(sequence) {
  const {target,desired,drawn} = sequence;
  const direction = Math.sign((desired ?? target) - target);
  const indices = [target,drawn];
  for (let step = 1; step <= 6; step++) {
   if (direction) indices.push(target + direction * step, target - direction * step);
   else indices.push(target + step,target - step);
  }
  return [...new Set(indices)].filter(index => index >= 0 && index < sequence.manifest.total);
 }

 function pump(sequence) {
  for (const index of order(sequence).slice(0, limit)) sequence.request(index);
 }

 function trim(sequence) {
  if (sequence.cache.size <= limit) return;
  const preferred = order(sequence);
  const priority = new Map(preferred.map((frame,index) => [frame,index]));
  const ranked = [...sequence.cache.keys()].sort((a,b) => (priority.get(a) ?? Infinity) - (priority.get(b) ?? Infinity));
  for (const frame of ranked.slice(limit)) sequence.cache.delete(frame);
 }

 function load(image, url, ready, failed) {
  let finished = false;
  const settle = fn => {
   if (finished) return;
   finished = true;
   image.onload = image.onerror = null;
   fn();
  };
  let fallback = typeof image.decode !== 'function';
  function useLoad() {
   fallback = true;
   if (image.complete) settle(image.naturalWidth ? ready : failed);
  }
  image.onload = () => { if (fallback) settle(ready); };
  image.onerror = () => settle(failed);
  image.src = url;
  if (!fallback) {
   try {
    image.decode().then(() => settle(ready), useLoad);
   } catch {
    useLoad();
   }
  }
 }

 function snap(sequence) {
  return {available:sequence.cache.size,inFlight:sequence.pending.size,
   decodedBytesEstimate:sequence.cache.size * decodedBytes,shown:sequence.drawn,target:sequence.target};
 }

 if (debug) {
  window.ramMobileDiagnostic = () => ({
   browser:navigator.userAgent, platform:navigator.platform, pixelRatio:devicePixelRatio,
   canvas2d:typeof CanvasRenderingContext2D !== 'undefined',imageDecode:typeof Image.prototype.decode==='function',
   pointerEvents:'PointerEvent' in window,dynamicViewport:CSS.supports('height','100dvh'),events:events.slice(),
  });
  const reportViewport = () => record('viewport',{inner:[innerWidth,innerHeight],visual:window.visualViewport
   ? [visualViewport.width,visualViewport.height,visualViewport.offsetTop] : null});
  window.addEventListener('resize',reportViewport,{passive:true});
  window.visualViewport?.addEventListener('resize',reportViewport,{passive:true});
  ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointercancel'].forEach(type =>
   document.addEventListener(type,event=>record(type,{cancelable:event.cancelable,prevented:event.defaultPrevented,
    points:event.touches?.length}),{passive:true}));
  reportViewport();
 }
 window.ramMobileRuntime = {pump,trim,load,snap,record};
})();
