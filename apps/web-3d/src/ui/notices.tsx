'use client';

import { ToastStack } from '@netverse/ui/react';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  NOTICE_SPECS,
  nextExpiry,
  noticeActionChosen,
  noticeDismissed,
  noticesExpired,
  visibleNotices,
} from '../state/notice-slice.ts';
import type { AppDispatch, RootState } from '../state/store.ts';
import { useUiLocale } from './text/locale-provider.tsx';

export default function Notices({
  compact,
  errorsOnly,
}: {
  compact: boolean;
  errorsOnly: boolean;
}) {
  const { messages } = useUiLocale();
  const dispatch = useDispatch<AppDispatch>();
  const notices = useSelector((state: RootState) => state.notices);
  const expiry = nextExpiry(notices);
  const visible = visibleNotices(notices);
  const eligible = errorsOnly
    ? visible.filter((notice) => NOTICE_SPECS[notice.kind].tone === 'error')
    : visible;
  const shown = compact ? eligible.slice(0, 1) : eligible;

  useEffect(() => {
    if (expiry === null) return;
    const timeout = window.setTimeout(
      () => dispatch(noticesExpired(Math.max(Date.now(), expiry))),
      Math.max(0, expiry - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [dispatch, expiry]);

  return (
    <ToastStack
      label={messages.notices.label}
      closeLabel={messages.notices.close}
      onDismiss={(id) => dispatch(noticeDismissed(Number(id)))}
      items={shown.map((notice) => {
        const spec = NOTICE_SPECS[notice.kind];
        return {
          id: notice.id,
          name: notice.kind,
          tone: spec.tone,
          message: messages.notices.messages[notice.kind],
          action: spec.action && {
            label: messages.notices.actions[spec.action],
            onAction: () => dispatch(noticeActionChosen(notice.id)),
          },
        };
      })}
    />
  );
}
