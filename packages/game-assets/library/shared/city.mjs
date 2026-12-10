import * as THREE from 'three';
import { createCityLoader } from './city-loader.mjs';
import { citySelection } from './city-data.mjs';
import { createCitySession } from './city-session.mjs';
import { createCityView } from './city-view.mjs';
import { element, loadShell, mountPageHead, readJson } from './shell.mjs';

const ROOT = new URL('../../', import.meta.url).href.replace(/\/$/, '');
const byId = (id) => document.getElementById(id);
const number = (value) => value.toLocaleString('vi-VN');
const events = new AbortController();
let session = null,
  viewer = null;

window.addEventListener(
  'pagehide',
  () => {
    events.abort();
    session?.dispose();
    viewer?.dispose();
    delete window.__cityMetrics;
  },
  { once: true },
);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

async function main() {
  const [shell, config] = await Promise.all([
    loadShell(),
    readJson(`${ROOT}/assets.config.json`, { signal: events.signal }),
  ]);
  if (events.signal.aborted) return;
  const section = mountPageHead(shell, 'city');
  const words = shell.text.city;
  const labels = shell.text.parts;
  const state = citySelection(location.search, section.maps);
  let currentMap = null;
  viewer = createCityView(byId('city-gl'), byId('city-host'), {
    onLockError: () => {
      byId('city-help').textContent = words.pointerDenied;
    },
  });
  window.__cityMetrics = () => viewer.metrics();

  function mapOptions() {
    const maps = section.maps.some((map) => map.id === state.mapId)
      ? section.maps
      : [...section.maps, { id: state.mapId, title: state.mapId }];
    byId('city-map').replaceChildren(
      ...maps.map(({ id, title }) => element('option', { value: id }, title)),
    );
    byId('city-map').value = state.mapId;
    byId('city-view').value = state.view;
  }

  function remember(push = false) {
    const query = new URLSearchParams({ map: state.mapId, view: state.view });
    history[push ? 'pushState' : 'replaceState'](null, '', `${location.pathname}?${query}`);
  }

  function showHelp() {
    byId('city-help').textContent = state.view === 'walk' ? words.walkHelp : words.topHelp;
  }

  function statisticsTable(statistics) {
    byId('city-placement-count').textContent = number(statistics.placements);
    byId('city-triangle-count').textContent = number(statistics.triangles);
    byId('city-pending-count').textContent = number(statistics.pending.length);
    const { budget } = statistics;
    byId('city-budget').replaceChildren(
      `${words.budget}: ${number(statistics.triangles)} / ${number(budget.total)} (${number(budget.perDistrict)} × ${budget.districts} ${words.districts}). `,
      element(
        'a',
        {
          href: 'https://github.com/netverse3d/netverse3d/blob/staging/docs/wiki/engineering/performance-budget.md',
          target: '_blank',
          rel: 'noopener',
        },
        words.budgetSource,
      ),
    );
    byId('city-budget').dataset.overBudget = String(statistics.triangles > budget.total);
    byId('city-source').textContent = words.triangleSource;
    byId('city-components-body').replaceChildren(
      ...statistics.components.map((row) =>
        element('tr', { 'data-kit': row.file, 'data-part': row.part }, [
          element('th', { scope: 'row' }, [
            element('a', { href: row.href }, labels.variantNames?.[row.part] ?? row.part),
            element('small', {}, labels.slots[row.slot] ?? row.slot),
          ]),
          element('td', {}, labels.kits[row.file] ?? row.kit),
          element('td', {}, number(row.count)),
          element('td', {}, number(row.triangles)),
          element('td', {}, number(row.totalTriangles)),
        ]),
      ),
    );
    byId('city-pending-note').textContent = statistics.pending.length
      ? words.pendingHelp
      : words.noPending;
    byId('city-pending').replaceChildren(
      ...statistics.pending.map((item) =>
        element('li', { class: 'finding', 'data-kit': item.kit, 'data-part': item.part }, [
          element('b', {}, `${item.kit} / ${item.part}`),
          ...(Number.isInteger(item.issue) && item.issue > 0
            ? [
                element(
                  'a',
                  {
                    href: `https://github.com/netverse3d/netverse3d/issues/${item.issue}`,
                    target: '_blank',
                    rel: 'noopener',
                  },
                  `#${item.issue}`,
                ),
              ]
            : []),
        ]),
      ),
    );
  }

  session = createCitySession({
    load: createCityLoader({ THREE, config, sections: shell.sections, base: ROOT, readJson }),
    onState(result) {
      document.body.dataset.ready =
        result.status === 'ready' ? 'true' : result.status === 'error' ? 'failed' : result.status;
      byId('problem').hidden = result.status !== 'error';
      byId('city-viewer').hidden = result.status !== 'ready';
      byId('city-results').hidden = result.status !== 'ready';
      byId('city-retry').disabled = result.status === 'loading';
      byId('city-reset').disabled = result.status !== 'ready';
      if (result.status !== 'ready') {
        currentMap = null;
        viewer.clear();
        byId('city-status').textContent = result.status === 'loading' ? words.loading : '';
        if (result.status === 'error')
          byId('problem').textContent = `${words.loadError} ${result.error.message}`;
        return;
      }
      currentMap = result.map;
      statisticsTable(result.statistics);
      viewer.show(result, state.view);
      byId('city-status').textContent =
        `${result.map.name} · ${result.statistics.components.length} ${words.components}`;
      showHelp();
    },
  });

  byId('city-map').addEventListener(
    'change',
    () => {
      state.mapId = byId('city-map').value;
      remember(true);
      void session.open(state.mapId);
    },
    { signal: events.signal },
  );
  byId('city-view').addEventListener(
    'change',
    () => {
      state.view = byId('city-view').value;
      remember();
      viewer.setView(state.view);
      showHelp();
    },
    { signal: events.signal },
  );
  byId('city-retry').addEventListener(
    'click',
    () => {
      void session.open(state.mapId);
    },
    { signal: events.signal },
  );
  byId('city-reset').addEventListener('click', () => viewer.setView(state.view), {
    signal: events.signal,
  });
  window.addEventListener(
    'popstate',
    () => {
      const next = citySelection(location.search, section.maps);
      const changed = state.mapId !== next.mapId;
      Object.assign(state, next);
      mapOptions();
      showHelp();
      if (changed || !currentMap) void session.open(state.mapId);
      else viewer.setView(state.view);
    },
    { signal: events.signal },
  );
  mapOptions();
  await session.open(state.mapId);
}

main().catch((error) => {
  if (events.signal.aborted) return;
  session?.dispose();
  viewer?.dispose();
  document.body.dataset.ready = 'failed';
  byId('city-status').textContent = '';
  byId('city-viewer').hidden = true;
  byId('city-results').hidden = true;
  byId('problem').hidden = false;
  byId('problem').textContent = `Không mở được Thành phố. ${error.message}`;
});
