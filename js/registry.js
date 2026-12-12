(function () {
  'use strict';

  const data = window.IH_CHARACTER_DATA;
  const form = document.getElementById('registryFilters');
  const results = document.getElementById('registryResults');
  const status = document.getElementById('registryStatus');
  const bottomCount = document.getElementById('registryBottomCount');
  const more = document.getElementById('registryMore');
  const dateFormat = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});
  const pointFormat = new Intl.NumberFormat();
  let controller;
  let filters;
  let nextOffset;

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function card(character) {
    const link = element('a', '', 'registry-card');
    link.href = `create.html?sheet=1#share=${encodeURIComponent(character.id)}`;
    const portrait = element('span', Array.from(character.name)[0]?.toUpperCase(), 'registry-portrait');
    portrait.setAttribute('aria-hidden', 'true');
    if (character.image) {
      const image = element('img');
      image.alt = '';
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => image.remove(), {once: true});
      image.src = character.image;
      portrait.append(image);
    }
    const details = element('div');
    details.append(element('h2', character.name));
    if (character.roleplayer) details.append(element('p', 'Played by ' + character.roleplayer));
    const identity = [character.race, character.gender].filter(Boolean).join(' · ');
    if (identity) details.append(element('p', identity));
    const measurements = [data.displayHeight(character.height), data.displayWeight(character.weight)].filter(Boolean).join(' · ');
    if (measurements) details.append(element('p', measurements));
    const grades = [['Grade', character.grade], ['Standing', character.standing], ['Power', character.power]]
      .filter(([, grade]) => grade).map(parts => parts.join(' ')).join(' · ');
    if (grades) details.append(element('p', grades));
    if (Number.isSafeInteger(character.pointsEarned)) details.append(element('p', `${pointFormat.format(character.pointsEarned)} points earned`));
    const skillTerm = filters.get('skill')?.toLowerCase();
    const matchingSkills = skillTerm ? character.skills.filter(skill => skill.toLowerCase().includes(skillTerm)) : [];
    const skills = [...new Set([...matchingSkills, ...character.skills])];
    if (skills.length) {
      const extra = skills.length > 5 ? ` · +${skills.length - 5} more` : '';
      details.append(element('p', skills.slice(0, 5).join(' · ') + extra, 'registry-skills'));
    }
    if (character.updatedAt) {
      const date = new Date(character.updatedAt * 1000);
      const time = element('time', 'Updated ' + dateFormat.format(date), 'registry-update');
      time.dateTime = date.toISOString();
      details.append(time);
    } else details.append(element('small', 'Update date unavailable', 'registry-update'));
    link.append(portrait, details);
    return link;
  }

  async function load(offset = 0) {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    more.disabled = true;
    if (!offset) {
      results.replaceChildren();
      more.hidden = true;
      bottomCount.hidden = true;
    }
    status.textContent = 'Loading characters…';
    const params = new URLSearchParams(filters);
    if (offset) params.set('offset', offset);
    try {
      const page = await data.fetchRegistry(params, request.signal);
      if (request.signal.aborted) return;
      results.append(...page.characters.map(card));
      nextOffset = page.nextOffset;
      more.hidden = nextOffset === null;
      const count = results.childElementCount;
      const formattedCount = pointFormat.format(count);
      const totalKnown = Number.isSafeInteger(page.total);
      const message = totalKnown
        ? `${formattedCount} out of ${pointFormat.format(page.total)} ${page.total === 1 ? 'character' : 'characters'} shown`
        : `${formattedCount} ${count === 1 ? 'character' : 'characters'} shown`;
      status.textContent = bottomCount.textContent = message;
      bottomCount.hidden = false;
    } catch (error) {
      if (!request.signal.aborted) status.textContent = error.message || 'Could not load characters.';
    } finally {
      if (!request.signal.aborted) more.disabled = false;
    }
  }

  function apply() {
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      const input = value.trim();
      if (!input) continue;
      if (name === 'taller' || name === 'shorter') {
        const cm = data.heightInCm(input);
        if (cm === null) {
          const field = form.elements.namedItem(name);
          field.setCustomValidity('Enter a height such as 6′ 2″ or 188 cm.');
          field.reportValidity();
          return;
        }
        params.set(name, cm);
      } else if (name === 'minPoints' || name === 'maxPoints') params.set(name, String(Number(input)));
      else params.set(name, input);
    }
    if (params.has('minPoints') && params.has('maxPoints') && Number(params.get('minPoints')) > Number(params.get('maxPoints'))) {
      const max = form.elements.namedItem('maxPoints');
      max.setCustomValidity('Maximum points must be at least the minimum.');
      max.reportValidity();
      return;
    }
    filters = params;
    load();
  }

  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  form.addEventListener('reset', () => {
    for (const field of form.elements) field.setCustomValidity?.('');
    setTimeout(apply, 0);
  });
  form.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
    if (event.target.name === 'minPoints') form.elements.namedItem('maxPoints').setCustomValidity('');
  });
  more.addEventListener('click', () => { if (nextOffset !== null) load(nextOffset); });
  apply();
})();
