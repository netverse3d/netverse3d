export const PILOT_MODEL = Object.freeze({ sidewalkBot: 'bot-d1.glb', human: 'human-hoodie.glb' });
export const PILOT_MODELS = Object.values(PILOT_MODEL);

export function kitByName(config, kit) {
  return config.kits.find((item) => item.file === `${kit}.glb`);
}

export function modelUrl(name, { config, base }) {
  const exported =
    config.kits.some((kit) => kit.file === name) ||
    [config.character.file, config.character.lodFile].includes(name);
  const folder = exported ? 'exported' : PILOT_MODELS.includes(name) ? 'library/models' : null;
  if (!folder) throw new RangeError(`Unknown model: ${name}`);
  return `${base.replace(/\/$/, '')}/${folder}/${name}`;
}

export function kitNameOf(file) {
  return file.endsWith('.glb') ? file.slice(0, -4) : file;
}
