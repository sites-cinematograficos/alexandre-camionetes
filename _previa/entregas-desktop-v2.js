/* Anima a revelação editorial em desktop; preserva a sequência original do efeito mobile. */
(() => {
  'use strict';
  const gallery = document.querySelector('#entregas');
  const photos = [...gallery.querySelectorAll('.mural .foto')];
  const desktop = matchMedia('(min-width: 761px) and (prefers-reduced-motion: no-preference)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);
  const originalPaint = window.paintEntregas;
  let frame = 0;

  function paintDesktop() {
    frame = 0;
    if (!desktop.matches) return;
    const range = Math.max(1, gallery.offsetHeight - innerHeight);
    const progress = clamp(-gallery.getBoundingClientRect().top / range);
    const starts = [.03, .22, .39, .56, .72];
    const spans = [.32, .31, .30, .29, .25];
    photos.forEach((photo, index) => {
      const amount = smooth(clamp((progress - starts[index]) / spans[index]));
      photo.style.setProperty('--entrada', amount.toFixed(4));
      photo.style.setProperty('--subida', `${((1 - amount) * 34).toFixed(2)}px`);
    });
  }

  function paint() {
    originalPaint?.();
    if (!frame) frame = requestAnimationFrame(paintDesktop);
  }

  window.paintEntregas = paint;
  desktop.addEventListener('change', paint);
  paint();
})();
