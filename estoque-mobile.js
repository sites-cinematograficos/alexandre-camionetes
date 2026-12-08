(() => {
  const grid = document.querySelector('#stock-grid');
  if (!grid) return;

  const summaryFields = [
    ['Ano', 'Ano'],
    ['Quilometragem', 'Km'],
    ['Combustível', 'Combustível'],
    ['Tração', 'Tração'],
  ];

  function enhance(card) {
    if (!(card instanceof HTMLElement) || !card.matches('.vehicle') || card.dataset.mobileStockReady) return;

    const info = card.querySelector('.vehicle-info');
    const specs = info?.querySelector('.specs');
    if (!info || !specs) return;

    const summary = document.createElement('div');
    summary.className = 'vehicle-summary';
    for (const [fieldName, label] of summaryFields) {
      const row = [...specs.children].find(item => item.querySelector('dt')?.textContent.trim() === fieldName);
      if (!row) continue;
      const value = row.querySelector('dd')?.textContent.trim() || 'Consultar';
      const item = document.createElement('span');
      item.className = 'vehicle-summary-item';
      const name = document.createElement('span');
      name.className = 'vehicle-summary-label';
      name.textContent = label;
      const content = document.createElement('strong');
      content.className = 'vehicle-summary-value';
      content.textContent = value.toLocaleLowerCase('pt-BR') === 'a confirmar' ? 'Consultar' : value;
      item.append(name, content);
      summary.append(item);
    }
    const title = info.querySelector('h3');
    title?.after(summary);

    const interest = info.querySelector(':scope > .interest');
    const details = info.querySelector(':scope > .stock-details-button');
    if (interest || details) {
      const actions = document.createElement('div');
      actions.className = 'vehicle-actions';
      if (interest) actions.append(interest);
      if (details) actions.append(details);
      info.append(actions);
    }

    card.dataset.mobileStockReady = 'true';
  }

  for (const card of grid.querySelectorAll('.vehicle')) enhance(card);
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement) {
          enhance(node);
          node.querySelectorAll?.('.vehicle').forEach(enhance);
        }
      }
    }
  }).observe(grid, {childList: true, subtree: true});
})();
