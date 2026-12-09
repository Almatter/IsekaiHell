(function () {
  'use strict';
  const status = document.getElementById('activeRpStatus');
  const results = document.getElementById('activeRpResults');
  const sort = document.getElementById('activeRpSort');
  const date = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});
  const titles = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
  let active = [];

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text || '';
    return node;
  }

  function capDate(started) {
    const month = started.getUTCMonth() + 3;
    const endOfMonth = new Date(Date.UTC(started.getUTCFullYear(), month + 1, 0)).getUTCDate();
    const cap = new Date(started);
    cap.setUTCMonth(month, Math.min(started.getUTCDate(), endOfMonth));
    return cap;
  }

  function maturityBadge(item, now) {
    const start = new Date(item.startedAt || item.firstListedAt);
    if (!(now >= capDate(start))) return null;
    const notice = element('p');
    notice.className = 'rp-maturity';
    notice.title = (item.startedAt ? 'Started ' : 'Listed as active by ') + date.format(start);
    notice.append(element('strong', 'Cap maturity'), element('span', 'No more points accrue. Wrap up or continue in a new part.'));
    if (!item.startedAt) notice.append(element('small', notice.title));
    return notice;
  }

  function card(item, now) {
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
    const posted = new Date(item.addedAt);
    const time = element('time', date.format(posted));
    time.dateTime = posted.toISOString();
    const attribution = element('p');
    attribution.className = 'rp-attribution';
    attribution.append(document.createTextNode(item.postedBy ? 'Posted by @' + item.postedBy + ' · ' : 'Posted '), time);
    link.append(attribution);
    const maturity = maturityBadge(item, now);
    if (maturity) link.append(maturity);
    if (item.summary) link.append(element('p', item.summary));
    if (item.tags?.length) {
      const tags = element('ul');
      tags.className = 'rp-tags';
      tags.setAttribute('aria-label', 'Recruitment tags');
      tags.append(...item.tags.map(tag => element('li', tag)));
      link.append(tags);
    }
    const open = element('span', 'Open on ' + item.platform + ' ↗');
    open.className = 'rp-link';
    link.append(open);
    return link;
  }

  function render() {
    const newest = (a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt);
    const ordered = [...active].sort(sort.value === 'title'
      ? (a, b) => titles.compare(a.title, b.title) || newest(a, b) : newest);
    const now = new Date();
    results.replaceChildren(...ordered.map(item => card(item, now)));
  }

  sort.addEventListener('change', render);

  fetch('data/active-rps.json', {cache: 'no-cache'}).then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(({items, updatedAt}) => {
    active = items;
    render();
    const count = items.length === 1 ? '1 active RP' : items.length + ' active RPs';
    status.textContent = count + ' · Last checked ' + date.format(new Date(updatedAt));
  }).catch(() => { status.textContent = 'Could not load active RPs. Refresh to try again.'; });
})();
