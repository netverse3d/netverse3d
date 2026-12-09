'use client';

import {
  Alert,
  Button,
  Dialog,
  Divider,
  GroupNav,
  NumberStepper,
  SegmentedControl,
  Select,
  SettingRow,
  Slider,
  Switch,
  Table,
  Text,
} from '@netverse/ui/react';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { appSettings } from '../settings/app-settings.ts';
import {
  INTERFACE_LANGUAGE,
  type SettingDefinition,
  type SettingValue,
  type SettingValues,
} from '../settings/catalog.ts';
import { planGroupReset } from '../settings/group-reset.ts';
import type { AppDispatch, AppStore, RootState } from '../state/store.ts';
import {
  controlFor,
  optionText,
  resetRows,
  settingText,
  settingsGroups,
  valueText,
  type ResetRow,
  type SettingsGroupKey,
  type SettingsMessages,
} from './settings-view.ts';
import { isInterfaceLocale } from './text/locale-catalog.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './settings-dialog.module.css';

const { catalog } = appSettings;
const useAppStore = useStore.withTypes<AppStore>();
const { settingChanged, settingsRestored } = appSettings.slice.actions;

interface UndoReset {
  group: SettingsGroupKey;
  count: number;
  snapshot: SettingValues;
}

function SettingControl({
  definition,
  value,
  labelId,
  descriptionId,
  onChange,
}: {
  definition: SettingDefinition;
  value: SettingValue;
  labelId: string;
  descriptionId?: string;
  onChange: (value: SettingValue) => void;
}) {
  const { messages, format, number } = useUiLocale();
  const text: SettingsMessages = messages.settings;
  const label = settingText(text, definition.label);
  switch (controlFor(definition)) {
    case 'switch':
      return (
        <Switch
          label=""
          tone="cyan"
          checked={value === true}
          onCheckedChange={onChange}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />
      );
    case 'segmented':
    case 'select': {
      if (definition.kind !== 'choice') return null;
      const options = definition.options.map((option) => ({
        value: option,
        label: optionText(text, definition, option),
      }));
      return controlFor(definition) === 'segmented' ? (
        <SegmentedControl
          label={label}
          value={String(value)}
          options={options}
          onValueChange={onChange}
        />
      ) : (
        <Select label={label} value={String(value)} options={options} onValueChange={onChange} />
      );
    }
    case 'slider':
      if (definition.kind !== 'range') return null;
      return (
        <Slider
          label={label}
          min={definition.min}
          max={definition.max}
          step={definition.step}
          value={Number(value)}
          valueText={(current) => valueText(text, number, definition, current)}
          onValueChange={onChange}
        />
      );
    case 'stepper':
      if (definition.kind !== 'integer') return null;
      return (
        <NumberStepper
          label={label}
          decreaseLabel={format(text.decrease, { label })}
          increaseLabel={format(text.increase, { label })}
          min={definition.min}
          max={definition.max}
          step={definition.step}
          value={Number(value)}
          onValueChange={onChange}
        />
      );
  }
}

function SettingsGroups() {
  const { messages, format, number, transfer, changeLocale, retryLocale } = useUiLocale();
  const text = messages.settings;
  const dispatch = useDispatch<AppDispatch>();
  const store = useAppStore();
  const values = useSelector((state: RootState) => appSettings.selectSettingValues(state));
  const [group, setGroup] = useState<SettingsGroupKey>('graphics');
  const [confirming, setConfirming] = useState<SettingsGroupKey | null>(null);
  const [undo, setUndo] = useState<UndoReset>();
  const undoArea = useRef<HTMLDivElement>(null);
  const resetArea = useRef<HTMLDivElement>(null);
  const confirmTitleId = useId();

  useEffect(() => {
    if (undo) undoArea.current?.querySelector('button')?.focus();
  }, [undo]);

  const change = (key: string, value: SettingValue) => {
    const apply = () => {
      setUndo(undefined);
      dispatch(settingChanged({ key, value }));
    };
    if (key === INTERFACE_LANGUAGE && isInterfaceLocale(value)) changeLocale(value, apply);
    else apply();
  };

  const applyValues = (next: SettingValues, after: (applied: SettingValues) => void) => {
    const apply = () => {
      const current = appSettings.selectSettingValues(store.getState());
      const applied = Object.fromEntries(
        Object.entries(next).filter(([key]) => Object.is(current[key], values[key])),
      );
      dispatch(settingsRestored(applied));
      after(applied);
    };
    const locale = next[INTERFACE_LANGUAGE];
    if (isInterfaceLocale(locale)) changeLocale(locale, apply);
    else apply();
  };

  const reset = (target: SettingsGroupKey) => {
    const plan = planGroupReset(catalog, values, target);
    setConfirming(null);
    if (plan.changes.length === 0) return;
    applyValues(plan.defaults, (applied) => {
      const changes = plan.changes.filter(({ key }) => Object.hasOwn(applied, key));
      const snapshot = Object.fromEntries(changes.map(({ key, current }) => [key, current]));
      if (changes.length) setUndo({ group: target, count: changes.length, snapshot });
    });
  };

  const restore = (previous: UndoReset) => {
    applyValues(previous.snapshot, () => {
      setUndo(undefined);
      resetArea.current?.querySelector<HTMLButtonElement>('[data-settings-reset]')?.focus();
    });
  };

  const groupContent = (key: SettingsGroupKey) => {
    const count = planGroupReset(catalog, values, key).changes.length;
    return (
      <>
        {catalog.settings
          .filter((definition) => definition.group === key)
          .map((definition) => {
            const isLanguage = definition.key === INTERFACE_LANGUAGE;
            const languageTransfer = isLanguage ? transfer : null;
            const controlValue =
              languageTransfer?.phase === 'loading'
                ? languageTransfer.locale
                : (values[definition.key] ?? definition.default);
            return (
              <Fragment key={definition.key}>
                <SettingRow
                  label={settingText(text, definition.label)}
                  description={settingText(text, definition.description)}
                  data-setting={definition.key}
                  control={({ labelId, descriptionId }) => {
                    const control = (
                      <SettingControl
                        definition={definition}
                        value={controlValue}
                        labelId={labelId}
                        descriptionId={descriptionId}
                        onChange={(value) => change(definition.key, value)}
                      />
                    );
                    if (!isLanguage) return control;
                    return (
                      <div className={styles.languageControl}>
                        {control}
                        {languageTransfer?.phase === 'loading' && (
                          <Text role="status" data-language-status="loading">
                            {text.language.loading}
                          </Text>
                        )}
                        {languageTransfer?.phase === 'error' && (
                          <Alert tone="error" data-language-status="error">
                            {text.language.error}
                            <Button
                              size="sm"
                              onClick={(event) => {
                                event.currentTarget
                                  .closest('[data-setting]')
                                  ?.querySelector<HTMLButtonElement>('button[aria-checked="true"]')
                                  ?.focus();
                                retryLocale();
                              }}
                            >
                              {text.language.retry}
                            </Button>
                          </Alert>
                        )}
                      </div>
                    );
                  }}
                />
                <Divider />
              </Fragment>
            );
          })}
        <div className={styles.footer} ref={key === group ? resetArea : undefined}>
          {undo?.group === key && (
            <div className={styles.undo} ref={undoArea}>
              <Alert tone="success">{format(text.resetDone, { count: undo.count })}</Alert>
              <Button
                size="sm"
                surface="ghost"
                tone="cyan"
                data-settings-undo
                onClick={() => restore(undo)}
              >
                {text.undo}
              </Button>
            </div>
          )}
          <Button
            size="sm"
            surface="neon"
            tone="warning"
            state={count ? 'idle' : 'disabled'}
            data-settings-reset={key}
            onClick={() => setConfirming(key)}
          >
            {count ? format(text.reset, { count }) : text.atDefault}
          </Button>
        </div>
      </>
    );
  };

  return (
    <>
      <GroupNav
        label={text.groupsLabel}
        lockedLabel={text.lockedLabel}
        headingLevel="3"
        value={group}
        onValueChange={(next) => setGroup(next as SettingsGroupKey)}
        items={settingsGroups(catalog).map(({ key, locked }) => {
          const group: { label: string; description?: string } = text.groups[key];
          return locked
            ? { value: key, label: group.label, locked: true }
            : {
                value: key,
                label: group.label,
                description: group.description,
                content: groupContent(key),
              };
        })}
      />
      <Dialog
        size="lg"
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={format(text.confirmTitle, {
          group: confirming ? text.groups[confirming].label : '',
        })}
        titleId={confirmTitleId}
        titleLevel={2}
        closeLabel={text.cancel}
        data-settings-confirm
        actions={
          <>
            <Button surface="ghost" tone="neutral" onClick={() => setConfirming(null)}>
              {text.cancel}
            </Button>
            <Button
              surface="neon"
              tone="warning"
              data-settings-confirm-reset
              onClick={() => confirming && reset(confirming)}
            >
              {text.confirm}
            </Button>
          </>
        }
      >
        <Text>{text.confirmBody}</Text>
        <Table
          caption={text.confirmCaption}
          density="compact"
          empty={text.confirmEmpty}
          rows={confirming ? resetRows(text, number, catalog, values, confirming) : []}
          rowKey={(row) => row.key}
          columns={[
            {
              key: 'name',
              header: text.confirmColumns.name,
              cell: (row: ResetRow) => row.label,
            },
            {
              key: 'current',
              header: text.confirmColumns.current,
              cell: (row) => row.current,
            },
            {
              key: 'default',
              header: text.confirmColumns.default,
              cell: (row) => row.default,
            },
          ]}
        />
      </Dialog>
    </>
  );
}

export default function SettingsDialog({
  open,
  onClose,
  onAccount,
}: {
  open: boolean;
  onClose: () => void;
  onAccount?: () => void;
}) {
  const { messages } = useUiLocale();
  const titleId = useId();
  return (
    <Dialog
      size="xl"
      open={open}
      onClose={onClose}
      title={messages.settings.title}
      titleId={titleId}
      titleLevel={2}
      closeLabel={messages.settings.close}
      data-settings-dialog
    >
      <SettingsGroups />
      {onAccount && <Button onClick={onAccount}>{messages.account.accountLabel}</Button>}
    </Dialog>
  );
}
