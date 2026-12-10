'use client';

import { HudZone, IconButton, Popover, type HudZoneState } from '@netverse/ui/react';
import { useId, useState, type ReactNode } from 'react';
import { usePwaInstallAction } from './pwa-actions.tsx';
import { settingText } from './settings-view.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './player-hud.module.css';

export default function HudLauncher({
  state,
  hidden,
  control,
  openInbox,
  openPeople,
  openSettings,
  hideAll,
}: {
  state: HudZoneState;
  hidden: boolean;
  control: ReactNode;
  openInbox?: () => void;
  openPeople?: () => void;
  openSettings: () => void;
  hideAll: () => void;
}) {
  const { messages } = useUiLocale();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerId = useId();
  const install = usePwaInstallAction();
  const label = settingText(messages.settings, 'settings.hud.launcher.label');

  function run(action: () => void) {
    document.getElementById(triggerId)?.focus();
    setMenuOpen(false);
    action();
  }

  const actions = (
    <>
      {openInbox && (
        <IconButton
          icon="mail"
          label={messages.launcher.inbox}
          shape="bevel-all"
          cut="md"
          aria-haspopup="dialog"
          onClick={() => run(openInbox)}
          data-launcher="inbox"
        />
      )}
      {openPeople && (
        <IconButton
          icon="friends"
          label={messages.launcher.people}
          shape="bevel-all"
          cut="md"
          aria-haspopup="dialog"
          onClick={() => run(openPeople)}
          data-launcher="people"
        />
      )}
      <IconButton
        icon="gear"
        label={messages.launcher.settings}
        shape="bevel-all"
        cut="md"
        aria-haspopup="dialog"
        onClick={() => run(openSettings)}
        data-launcher="settings"
      />
      {install}
      <IconButton
        icon="camera"
        label={messages.hud.hideAll}
        onClick={() => run(hideAll)}
        data-hide-hud
      />
    </>
  );

  return (
    <HudZone
      zone="launcher"
      state={state === 'hidden' && !hidden ? 'compact' : state}
      data-visibility={state}
    >
      {state === 'expanded' && (
        <>
          {actions}
          {control}
        </>
      )}
      {state === 'compact' && (
        <Popover
          open={menuOpen}
          onOpenChange={setMenuOpen}
          title={label}
          side="bottom"
          align="end"
          trigger={
            <IconButton
              id={triggerId}
              icon="chevronDown"
              label={label}
              shape="bevel-all"
              cut="md"
              data-launcher="menu"
            />
          }
        >
          <div className={styles.launcherMenu} onClick={() => setMenuOpen(false)}>
            {actions}
            {control}
          </div>
        </Popover>
      )}
      {state === 'hidden' && !hidden && control}
    </HudZone>
  );
}
