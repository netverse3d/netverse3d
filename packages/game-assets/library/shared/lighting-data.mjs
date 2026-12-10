import { LIGHTING_PRESETS } from '../../runtime/lighting.mjs';

export { createFrameMeasurement } from '../../runtime/frame-measurement.mjs';

export const PRESET_LABELS = {
  studio: 'Studio',
  'character-studio': 'Studio nhân vật',
  'shop-neon': 'Tiệm neon',
  'shop-dim': 'Tiệm trầm',
  'shop-warm': 'Tiệm ấm',
  'shop-daylight': 'Tiệm sáng',
  'street-night': 'Phố đêm',
  'showcase-baked': 'Ánh sáng nướng sẵn',
};

export function lightingChoices(config, text = {}) {
  const choice = (file, part, label, kind) => ({
    id: `${file}:${part ?? ''}`,
    file,
    part,
    label,
    kind,
  });
  return [
    choice(config.character.file, null, 'Nhân vật', 'character'),
    ...(config.character.lodFile
      ? [choice(config.character.lodFile, null, 'Nhân vật · bản nhẹ', 'character')]
      : []),
    ...(config.props ?? []).map((prop) => choice(prop.file, prop.object, prop.object, 'prop')),
    ...config.kits.flatMap((kit) =>
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.flatMap((variant) => {
          const name = `${slot}_${variant}`;
          const label =
            text.parts?.variantNames?.[name] ?? `${text.parts?.slots?.[slot] ?? slot} · ${variant}`;
          const kitName = text.parts?.kits?.[kit.file] ?? kit.file;
          return [
            choice(kit.file, name, `${kitName} / ${label}`, 'part'),
            ...(spec.lod
              ? [
                  choice(
                    kit.file,
                    `${name}_${spec.lod.suffix}`,
                    `${kitName} / ${label} · bản nhẹ`,
                    'part',
                  ),
                ]
              : []),
          ];
        }),
      ),
    ),
    ...(config.scenes ?? []).map((scene) => choice(scene.file, null, scene.id, 'scene')),
  ];
}

export function benchState(search, choices) {
  const query = new URLSearchParams(search);
  return {
    asset: choices.find(({ id }) => id === query.get('asset'))?.id ?? choices[0].id,
    preset: Object.hasOwn(LIGHTING_PRESETS, query.get('preset')) ? query.get('preset') : 'studio',
    shadows: query.get('shadows') === '1',
    bloom: query.get('bloom') !== '0',
    fog: query.get('fog') !== '0',
    criteria: query.get('criteria') === '1',
    view: ['iso', 'front', 'side'].includes(query.get('view')) ? query.get('view') : 'iso',
  };
}

export function benchSearch(state) {
  return new URLSearchParams({
    asset: state.asset,
    preset: state.preset,
    shadows: state.shadows ? '1' : '0',
    bloom: state.bloom ? '1' : '0',
    fog: state.fog ? '1' : '0',
    criteria: state.criteria ? '1' : '0',
    view: state.view,
  }).toString();
}
