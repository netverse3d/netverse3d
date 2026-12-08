import '../../../tokens/index.css';
import '../../../components/components.css';
import { createRoot } from 'react-dom/client';
import { Button, Dialog, IconButton, NotificationBell } from '../../../react/index.ts';

const container = document.getElementById('root');
if (container)
  createRoot(container).render(
    <main>
      <Button data-glow-case="button-default">Default</Button>
      <Button data-glow-case="button-soft" glow="soft">
        Soft
      </Button>
      <Button data-glow-case="button-strong" surface="neon" glow="strong">
        Strong
      </Button>
      <IconButton data-glow-case="icon-default" icon="bell" label="Default" />
      <IconButton data-glow-case="icon-soft" icon="bell" label="Soft" glow="soft" />
      <NotificationBell data-glow-case="bell" count={2} label="Bell" />
      <Dialog open title="Dialog" titleId="glow-dialog" closeLabel="Close" onClose={() => {}}>
        <p>Body</p>
      </Dialog>
    </main>,
  );
