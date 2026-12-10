import '../../../tokens/index.css';
import '../../../components/components.css';
import { createRoot } from 'react-dom/client';
import { Avatar, CharacterStage } from '../../../react/index.ts';

const canvas = document.createElement('canvas');
canvas.width = 8;
canvas.height = 8;
canvas.getContext('2d')?.fillRect(0, 0, 8, 8);
const GOOD = canvas.toDataURL('image/png');

const container = document.getElementById('root');
if (container)
  createRoot(container).render(
    <main>
      <section data-fixture="good">
        <Avatar label="Good" src={GOOD} initials="GD" />
      </section>
      <section data-fixture="broken">
        <Avatar label="Broken" src="/missing-avatar.webp" initials="BR" />
      </section>
      <section data-fixture="stage">
        <CharacterStage label="Stage" emptyLabel="Empty" src={GOOD} />
      </section>
    </main>,
  );
