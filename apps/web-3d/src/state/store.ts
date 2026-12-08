import {
  configureStore,
  createListenerMiddleware,
  type ListenerMiddlewareInstance,
} from '@reduxjs/toolkit';
import { appSettings } from '../settings/app-settings.ts';
import { connectSettingsStorage } from '../settings/settings-slice.ts';
import {
  browserSettingsStorage,
  readDeviceSettings,
  type SettingsStorageArea,
} from '../settings/storage.ts';
import { noticeAdded, noticeSlice, noticesWithdrawn, type NoticeKind } from './notice-slice.ts';
import { seatRequestTimedOut, sessionChanged, sessionEnded, shopSlice } from './shop-slice.ts';

const SESSION_NOTICES: readonly NoticeKind[] = ['session-expired', 'session-left'];

function connectNotices(listener: ListenerMiddlewareInstance) {
  listener.startListening({
    actionCreator: sessionEnded,
    effect: (action, api) => {
      api.dispatch(noticeAdded(action.payload === 'expired' ? 'session-expired' : 'session-left'));
    },
  });
  listener.startListening({
    actionCreator: sessionChanged,
    effect: (action, api) => {
      if (action.payload) api.dispatch(noticesWithdrawn(SESSION_NOTICES));
    },
  });
  listener.startListening({
    actionCreator: seatRequestTimedOut,
    effect: (action, api) => {
      const waiting = (api.getOriginalState() as RootState).shop.seating.pending;
      const unanswered =
        waiting?.seatId === action.payload.seatId && waiting.action === action.payload.action;
      if (unanswered) api.dispatch(noticeAdded('seat-timeout'));
    },
  });
}

export function createAppStore({
  settingsArea = browserSettingsStorage(),
}: { settingsArea?: SettingsStorageArea | null } = {}) {
  const listener = createListenerMiddleware();
  const store = configureStore({
    reducer: {
      shop: shopSlice.reducer,
      notices: noticeSlice.reducer,
      settings: appSettings.slice.reducer,
    },
    preloadedState: {
      settings: { values: readDeviceSettings(appSettings.catalog, settingsArea) },
    },
    middleware: (defaults) => defaults().prepend(listener.middleware),
  });
  connectNotices(listener);
  connectSettingsStorage(listener, appSettings, settingsArea);
  return { store, listener };
}

export type AppStore = ReturnType<typeof createAppStore>['store'];
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
