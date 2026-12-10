import '../../../tokens/index.css';
import '../../../components/components.css';
import { createRoot } from 'react-dom/client';
import { ListItem } from '../../../react/index.ts';

const container = document.getElementById('root');
if (container)
  createRoot(container).render(
    <main>
      <ul>
        <ListItem
          actions={{
            label: 'Actions',
            items: [
              { id: 'profile', icon: 'profile', label: 'Profile', onSelect: () => undefined },
              { id: 'find', icon: 'locate', label: 'Find', onSelect: () => undefined },
              {
                id: 'chat',
                icon: 'chat',
                label: 'Chat',
                disabled: true,
                onSelect: () => undefined,
              },
            ],
          }}
        >
          Lan Anh
        </ListItem>
      </ul>
    </main>,
  );
