'use client';

import { useState } from 'react';
import { Provider } from 'react-redux';
import { createAppStore } from '../src/state/store.ts';
import { useAccountEntry } from './account-entry.tsx';
import ShopView from './shop-view.tsx';

export default function GameRoot() {
  const [app] = useState(createAppStore);
  const entry = useAccountEntry();
  return (
    <Provider store={app.store}>
      <ShopView app={app} entry={entry} />
      {entry.onboarding}
    </Provider>
  );
}
