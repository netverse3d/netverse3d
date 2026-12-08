import '../../../tokens/index.css';
import '../../../components/components.css';
import '../../../library/library.css';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  expandedHud,
  HUD_STATES,
  HUD_ZONES,
  HudPreview,
  type HudStates,
} from '../../../library/demos.tsx';
import text from '../../../library/text.json';

function statesFromQuery(): HudStates {
  const query = new URLSearchParams(window.location.search);
  const states = expandedHud();
  for (const zone of HUD_ZONES) {
    const wanted = query.get(zone);
    const state = HUD_STATES.find((value) => value === wanted);
    if (state) states[zone] = state;
  }
  return states;
}

function Screen() {
  const [states, setStates] = useState(statesFromQuery);
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <HudPreview
        text={text.components}
        states={states}
        onChange={(zone, state) => setStates({ ...states, [zone]: state })}
      />
    </div>
  );
}

const host = document.createElement('div');
document.body.append(host);
createRoot(host).render(<Screen />);
