/* Anima a revelação editorial em desktop; preserva a sequência original do efeito mobile. */
(() => {
  'use strict';
  const gallery = document.querySelector('#entregas');
  const photos = [...gallery.querySelectorAll('.mural .foto')];
  const desktop = matchMedia('(min-width: 761px) and (prefers-reduced-motion: no-preference)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const originalPaint = window.paintEntregas;
  let frame = 0;

  function paintDesktop() {
    frame = 0;
    if (!desktop.matches) return;
    const range = Math.max(1, gallery.offsetHeight - innerHeight);
    const progress = clamp(-gallery.getBoundingClientRect().top / range);
    const drift = [14, -11, 9, -8, 12];
    photos.forEach((photo, index) => {
      const amount = (0.5 - progress) * drift[index];
      photo.style.setProperty('--subida', `${amount.toFixed(2)}px`);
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
