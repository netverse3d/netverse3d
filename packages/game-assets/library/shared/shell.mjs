import { navItems, sectionTabs } from './catalog.mjs';

const SHARED = new URL('./', import.meta.url);

export async function readJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

export function element(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined) node.setAttribute(name, value);
  }
  for (const child of [children].flat()) {
    node.append(child);
  }
  return node;
}

export function stateBadge(state, text) {
  return element('span', { class: 'badge', 'data-state': state }, text.states[state]);
}

export async function loadShell() {
  const [sections, text] = await Promise.all([
    readJson(new URL('sections.json', SHARED)),
    readJson(new URL('text.json', SHARED)),
  ]);
  return { sections, text };
}

export function mountNav(target, { sections, text }, currentId) {
  const links = navItems(sections, currentId).map((item) => {
    const badge = item.state === 'rebuilt' ? [] : [stateBadge(item.state, text)];
    const link = item.href
      ? element(
          'a',
          {
            class: 'gallery-link',
            href: item.href,
            'aria-current': item.current ? 'page' : null,
          },
          [item.title, ...badge],
        )
      : element('span', { class: 'gallery-link', 'aria-disabled': 'true' }, [item.title, ...badge]);
    return element('li', {}, link);
  });
  target.replaceChildren(
    element('a', { class: 'gallery-brand', href: 'index.html' }, [
      element('b', {}, text.brand),
      element('span', {}, text.brandNote),
    ]),
    element(
      'nav',
      { 'aria-label': text.navLabel },
      element('ul', { class: 'gallery-links' }, links),
    ),
    element('p', { class: 'gallery-foot' }, text.foot),
  );
}

export function mountPageHead(shell, sectionId, view = 0) {
  const { sections, text } = shell;
  const section = sections.find((item) => item.id === sectionId);
  const byId = (id) => document.getElementById(id);
  mountNav(byId('nav'), shell, sectionId);
  byId('page-title').textContent = section.title;
  byId('page-badge').replaceChildren(stateBadge(section.state, text));
  byId('page-summary').textContent = section.summary;
  const tabs = sectionTabs(section, view === 0 ? 'main' : `view:${view}`, text.mainPage);
  byId('page-tabs').replaceChildren(
    ...tabs.map((tab) =>
      element(
        'a',
        { class: 'stage-tab', href: tab.href, 'aria-current': tab.current ? 'page' : null },
        tab.title,
      ),
    ),
  );
  byId('page-tabs').hidden = tabs.length < 2;
  document.title = `${section.title} · ${text.brand}`;
  return section;
}
