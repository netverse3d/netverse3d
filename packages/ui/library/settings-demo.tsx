import { Fragment, useEffect, useId, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  Divider,
  GroupNav,
  SegmentedControl,
  SettingRow,
  Switch,
  Table,
  Text,
} from '../react/index.ts';
import type libraryText from './text.json';

export type SettingsText = (typeof libraryText)['components']['settings'];

type GroupKey = 'graphics' | 'interface';
type SettingKey = keyof SettingsText['rows'];
type SettingValues = Record<SettingKey, string | boolean>;
type Change = { key: SettingKey; current: string; target: string };

const DEFAULT_VALUES: SettingValues = {
  quality: 'medium',
  shadows: true,
  status: 'expanded',
  launcher: 'expanded',
  notices: 'expanded',
};
const STARTING_VALUES: SettingValues = { ...DEFAULT_VALUES, quality: 'high', shadows: false };
const GROUP_SETTINGS: Record<GroupKey, readonly SettingKey[]> = {
  graphics: ['quality', 'shadows'],
  interface: ['status', 'launcher', 'notices'],
};
const LOCKED_GROUPS = ['audio', 'controls', 'voice', 'sharing', 'privacy', 'notices'] as const;
const QUALITY_LEVELS = ['low', 'medium', 'high'] as const;
const ZONE_STATES = ['expanded', 'compact', 'hidden'] as const;
const ALWAYS_SHOWN: readonly SettingKey[] = ['notices'];

function fill(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (result, [name, value]) => result.replace(`{${name}}`, String(value)),
    template,
  );
}

function changesIn(group: GroupKey, values: SettingValues, text: SettingsText): Change[] {
  const shown = (value: string | boolean) =>
    typeof value === 'boolean'
      ? text.values[value ? 'on' : 'off']
      : text.values[value as keyof SettingsText['values']];
  return GROUP_SETTINGS[group]
    .filter((key) => values[key] !== DEFAULT_VALUES[key])
    .map((key) => ({ key, current: shown(values[key]), target: shown(DEFAULT_VALUES[key]) }));
}

export function SettingsDemo({
  text,
  headingLevel = '3',
}: {
  text: SettingsText;
  headingLevel?: '2' | '3';
}) {
  const [values, setValues] = useState(STARTING_VALUES);
  const [group, setGroup] = useState<GroupKey>('graphics');
  const [confirming, setConfirming] = useState<GroupKey | null>(null);
  const [undo, setUndo] = useState<{ group: GroupKey; count: number; before: SettingValues }>();
  const undoArea = useRef<HTMLDivElement>(null);
  const confirmTitleId = useId();

  useEffect(() => {
    if (undo) undoArea.current?.querySelector('button')?.focus();
  }, [undo]);

  const change = (key: SettingKey, value: string | boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    setUndo(undefined);
  };

  const reset = (target: GroupKey) => {
    const count = changesIn(target, values, text).length;
    const defaults = Object.fromEntries(
      GROUP_SETTINGS[target].map((key) => [key, DEFAULT_VALUES[key]]),
    );
    setUndo({ group: target, count, before: values });
    setValues({ ...values, ...defaults });
    setConfirming(null);
  };

  const control = (key: SettingKey, labelId: string, descriptionId?: string) => {
    const value = values[key];
    if (typeof value === 'boolean')
      return (
        <Switch
          label=""
          tone="cyan"
          checked={value}
          onCheckedChange={(checked) => change(key, checked)}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />
      );
    const options = key === 'quality' ? QUALITY_LEVELS : ZONE_STATES;
    return (
      <SegmentedControl
        label={text.rows[key].label}
        value={value}
        options={options.map((option) => ({
          value: option,
          label: text.values[option],
          disabled: option === 'hidden' && ALWAYS_SHOWN.includes(key),
        }))}
        onValueChange={(next) => change(key, next)}
      />
    );
  };

  const groupContent = (key: GroupKey) => {
    const count = changesIn(key, values, text).length;
    return (
      <>
        {GROUP_SETTINGS[key].map((setting) => (
          <Fragment key={setting}>
            <SettingRow
              label={text.rows[setting].label}
              description={text.rows[setting].description}
              control={({ labelId, descriptionId }) => control(setting, labelId, descriptionId)}
            />
            <Divider />
          </Fragment>
        ))}
        <div className="nv-settings-demo__footer">
          {undo?.group === key && (
            <div className="nv-settings-demo__undo" ref={undoArea}>
              <Alert tone="success">{fill(text.resetDone, { count: undo.count })}</Alert>
              <Button
                glow="none"
                size="sm"
                surface="ghost"
                tone="cyan"
                onClick={() => {
                  setValues(undo.before);
                  setUndo(undefined);
                }}
              >
                {text.undo}
              </Button>
            </div>
          )}
          <Button
            glow="none"
            size="sm"
            surface="neon"
            tone="warning"
            state={count ? 'idle' : 'disabled'}
            onClick={() => setConfirming(key)}
          >
            {count ? fill(text.reset, { count }) : text.atDefault}
          </Button>
        </div>
      </>
    );
  };

  return (
    <div className="nv-settings-demo">
      <GroupNav
        label={text.groupsLabel}
        lockedLabel={text.lockedLabel}
        headingLevel={headingLevel}
        value={group}
        onValueChange={(next) => setGroup(next as GroupKey)}
        items={[
          ...(['graphics', 'interface'] as const).map((key) => ({
            value: key,
            label: text.groups[key].label,
            description: text.groups[key].description,
            content: groupContent(key),
          })),
          ...LOCKED_GROUPS.map((key) => ({
            value: key,
            label: text.groups[key].label,
            locked: true,
          })),
        ]}
      />
      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={fill(text.confirmTitle, {
          group: confirming ? text.groups[confirming].label : '',
        })}
        titleId={confirmTitleId}
        titleLevel={2}
        size="lg"
        closeLabel={text.cancelLabel}
        actions={
          <>
            <Button glow="none" surface="ghost" tone="neutral" onClick={() => setConfirming(null)}>
              {text.cancel}
            </Button>
            <Button
              glow="none"
              surface="neon"
              tone="warning"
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
          rows={confirming ? changesIn(confirming, values, text) : []}
          rowKey={(row) => row.key}
          columns={[
            {
              key: 'name',
              header: text.confirmColumns.name,
              cell: (row: Change) => text.rows[row.key].label,
            },
            { key: 'current', header: text.confirmColumns.current, cell: (row) => row.current },
            { key: 'default', header: text.confirmColumns.default, cell: (row) => row.target },
          ]}
        />
      </Dialog>
    </div>
  );
}
