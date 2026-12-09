(function () {
  'use strict';
  const status = document.getElementById('activeRpStatus');
  const results = document.getElementById('activeRpResults');
  const date = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text || '';
    return node;
  }

  function card(item) {
    const link = element('a');
    link.className = 'rp-card';
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (item.image) {
      const image = element('img');
      image.loading = 'lazy';
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => image.remove(), {once: true});
      image.src = item.image;
      link.append(image);
    }
    link.append(element('h2', item.title));
    if (item.summary) link.append(element('p', item.summary));
    link.append(element('span', 'Open on ' + item.platform + ' ↗'));
    return link;
  }

  fetch('data/active-rps.json', {cache: 'no-cache'}).then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(({items, updatedAt}) => {
    results.replaceChildren(...items.map(card));
    const count = items.length === 1 ? '1 active RP' : items.length + ' active RPs';
    status.textContent = count + ' · Last checked ' + date.format(new Date(updatedAt));
  }).catch(() => { status.textContent = 'Could not load active RPs. Refresh to try again.'; });
})();
