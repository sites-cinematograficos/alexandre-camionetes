(() => {
  const header = document.querySelector('.site-header');
  const contact = document.querySelector('#contato');
  let frame;

  function update() {
    frame = undefined;
    const headerBounds = header.getBoundingClientRect();
    const middle = headerBounds.top + headerBounds.height / 2;
    const bounds = contact.getBoundingClientRect();
    header.classList.toggle('is-on-light', bounds.top <= middle && bounds.bottom > middle);
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(update);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  new ResizeObserver(schedule).observe(document.body);
  update();
})();
