import { useState, type ReactNode } from 'react';
import {
  Accordion,
  ActionButton,
  Alert,
  Avatar,
  Badge,
  BrandMark,
  Breadcrumb,
  Button,
  CharacterStage,
  Checkbox,
  Chip,
  ColorSwatch,
  ConfirmDialog,
  PlayerName,
  Dialog,
  Divider,
  Drawer,
  DropdownMenu,
  GroupNav,
  EmptyState,
  Heading,
  HudFrame,
  EdgePointer,
  HudZone,
  FilePicker,
  MediaImage,
  ItemGrid,
  IconButton,
  KeyHint,
  Keycap,
  ListItem,
  NotificationBell,
  NumberStepper,
  Meter,
  Overlay,
  Pagination,
  Panel,
  PlayerBadge,
  PlayerCard,
  Popover,
  ProgressBar,
  RadioGroup,
  SearchField,
  SegmentedControl,
  Select,
  SettingRow,
  ShopCard,
  Skeleton,
  Slider,
  Spinner,
  Status,
  Subtitle,
  Switch,
  Table,
  Tabs,
  Text,
  TextLink,
  Textarea,
  TextField,
  Tile,
  Toast,
  ToastStack,
  Tooltip,
  TooltipGroup,
  type HudZoneName,
  type HudZoneState,
} from '../react/index.ts';
import { Icon } from '../react/icon.tsx';
import { componentProps } from '../src/registry.mjs';
import portraitImage from './media/player-portrait.jpg';
import shopImage from './media/shop.jpg';
import type libraryText from './text.json';

export type ComponentText = (typeof libraryText)['components'];
export type DemoValues = Record<string, string>;
export type DemoProps = { text: ComponentText; values: DemoValues; closed?: boolean };
export type RegistryEntry = {
  id: string;
  demo: string;
  uses: string[];
  props: Record<string, string[]>;
};

const DEMO_DEFAULTS: Record<string, DemoValues> = {
  button: { shape: 'bevel', surface: 'filled', duo: 'magenta', glow: 'none' },
  panel: { shape: 'bevel', surface: 'glass', duo: 'cyan' },
  card: { shape: 'bevel-all', surface: 'glass', duo: 'cyan', cut: 'lg' },
  icon: { shape: 'hex', surface: 'neon', tone: 'cyan', glow: 'none' },
  'key-hint': { shape: 'bevel', surface: 'glass', duo: 'cyan' },
  profile: { shape: 'notch', tone: 'magenta', duo: 'cyan', cut: 'sm' },
};

function variants(values: DemoValues) {
  return values as Record<string, never>;
}

export function initialValues(registry: object, entry: RegistryEntry): DemoValues {
  const options = componentProps(registry, entry) as Record<string, string[]>;
  const firsts = Object.entries(options).map(([key, list]) => [key, list[0] ?? '']);
  const preferred = Object.entries(DEMO_DEFAULTS[entry.demo] ?? {}).filter(
    ([key]) => key in options,
  );
  return Object.fromEntries([...firsts, ...preferred]);
}

export function QuestPanel({ text, values = {} }: { text: ComponentText; values?: DemoValues }) {
  return (
    <Panel
      shape="bevel"
      tone="accent"
      duo="cyan"
      {...variants(values)}
      title={text.quests}
      titleLevel={3}
      subtitle={text.questSubtitle}
      meta={text.questCount}
    >
      <Checkbox label={text.questDone} defaultChecked />
      <Checkbox label={text.questOpen} />
    </Panel>
  );
}

export function PlayerDemo({ text, values = {} }: { text: ComponentText; values?: DemoValues }) {
  return (
    <PlayerBadge
      {...variants(values)}
      name={text.player}
      level={text.level}
      progress={0.64}
      progressLabel={text.level}
    />
  );
}

export function ShopDemo({ text, values = {} }: { text: ComponentText; values?: DemoValues }) {
  return (
    <ShopCard
      tone="accent"
      {...variants(values)}
      name={text.shopName}
      about={text.shopAbout}
      imageSrc={shopImage}
      rows={[
        { icon: 'monitor', label: text.shopKind },
        { icon: 'seats', label: text.shopSeats },
      ]}
      status={text.shopOpen}
      action={<IconButton icon="chevron" label={text.icons.chevron} shape="bevel" />}
    />
  );
}

export function LoginForm({ text }: { text: ComponentText }) {
  return (
    <>
      <TextField label={text.email} type="email" placeholder={text.emailPlaceholder} />
      <TextField label={text.password} type="password" state="error" message={text.passwordError} />
      <Button size="lg" block>
        {text.login}
      </Button>
      <div className="nv-dialog__links">
        <TextLink href="#components">{text.signup}</TextLink>
        <TextLink href="#components">{text.forgot}</TextLink>
      </div>
    </>
  );
}

function SearchDemo({ text, values }: DemoProps) {
  const [query, setQuery] = useState(text.searchSample);
  return (
    <SearchField
      {...variants(values)}
      label={text.searchLabel}
      placeholder={text.searchPlaceholder}
      value={query}
      onValueChange={setQuery}
      clearLabel={text.clear}
    />
  );
}

function DialogDemo({ text, values }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{text.login}</Button>
      <Dialog
        {...variants(values)}
        open={open}
        title={text.login}
        titleId="library-dialog-title"
        closeLabel={text.icons.close}
        onClose={() => setOpen(false)}
      >
        <LoginForm text={text} />
      </Dialog>
    </>
  );
}

function ConfirmDialogDemo({ text, values }: DemoProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{text.confirmDemo.trigger}</Button>
      <ConfirmDialog
        {...variants(values)}
        open={open}
        title={text.confirmDemo.title}
        titleId="library-confirm-title"
        closeLabel={text.icons.close}
        description={text.confirmDemo.description}
        confirmLabel={text.confirmDemo.confirm}
        cancelLabel={text.confirmDemo.cancel}
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

const MENU_ICONS = { sit: 'monitor', invite: 'friends', report: 'gear' } as const;

function MenuDemo({ text, closed }: DemoProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <DropdownMenu
      defaultOpen={!closed}
      label={text.menuLabel}
      trigger={<Button size="sm">{chosen ?? text.menuTrigger}</Button>}
      items={Object.entries(MENU_ICONS).map(([id, icon]) => ({
        id,
        icon,
        label: text.menuItems[id as keyof typeof MENU_ICONS],
        onSelect: () => setChosen(text.menuItems[id as keyof typeof MENU_ICONS]),
      }))}
    />
  );
}

const TAB_KEYS = ['stats', 'items', 'friends'] as const;
const SEGMENT_KEYS = ['day', 'week', 'month'] as const;
const DEMO_PAGES = 5;

function PaginationDemo({ text }: DemoProps) {
  const [page, setPage] = useState(1);
  return (
    <Pagination
      page={page}
      totalPages={DEMO_PAGES}
      onPageChange={setPage}
      label={text.pagesLabel}
      previousLabel={text.previous}
      nextLabel={text.next}
      pageLabel={(current, total) =>
        text.pageOf.replace('{page}', String(current)).replace('{total}', String(total))
      }
    />
  );
}

const TOAST_TONES = ['error', 'warning', 'info'] as const;

function ToastStackDemo({ text }: DemoProps) {
  const [shown, setShown] = useState<readonly string[]>(TOAST_TONES);
  return (
    <div className="nv-demo-toasts">
      <ToastStack
        label={text.toastStackLabel}
        closeLabel={text.toastClose}
        onDismiss={(id) => setShown(shown.filter((tone) => tone !== id))}
        items={TOAST_TONES.filter((tone) => shown.includes(tone)).map((tone) => ({
          id: tone,
          tone,
          message: text.toastSamples[tone],
          action:
            tone === 'info'
              ? {
                  label: text.toastAction,
                  onAction: () => setShown(shown.filter((t) => t !== tone)),
                }
              : undefined,
        }))}
      />
      <Button size="sm" surface="ghost" onClick={() => setShown(TOAST_TONES)}>
        {text.toastReset}
      </Button>
    </div>
  );
}

const SWATCH_COLORS = {
  magenta: 'var(--ui-neon-magenta)',
  cyan: 'var(--ui-neon-cyan)',
  accent: 'var(--ui-accent)',
  peach: 'var(--ui-highlight)',
  mint: 'var(--ui-success)',
} as const;

const OUTFIT = [
  { id: 'hoodie', icon: 'run' },
  { id: 'bag', icon: 'bag' },
  { id: 'headset', icon: 'chat', locked: true },
  { id: 'camera', icon: 'camera', locked: true },
] as const;

const ACCORDION_KEYS = ['specs', 'history', 'rules'] as const;
const BREADCRUMB_KEYS = ['district', 'shop', 'machines'] as const;
const TABLE_KEYS = ['machine', 'zone', 'state', 'hours'] as const;

function MachineDetails({ text }: { text: ComponentText }) {
  return (
    <Accordion
      defaultValue={['specs']}
      items={ACCORDION_KEYS.map((key) => ({
        value: key,
        title: text.accordionItems[key].title,
        content: text.accordionItems[key].body,
      }))}
    />
  );
}

export const HUD_ZONES: readonly HudZoneName[] = [
  'status',
  'context-action',
  'launcher',
  'state-bar',
  'notices',
];
export const HUD_STATES: readonly HudZoneState[] = ['expanded', 'compact', 'hidden'];
export type HudStates = Record<HudZoneName, HudZoneState>;

export function expandedHud(): HudStates {
  return Object.fromEntries(HUD_ZONES.map((zone) => [zone, 'expanded'])) as HudStates;
}

const LAUNCHER_ICONS = ['bag', 'friends', 'chat', 'gear'] as const;
const HUD_NOTICE_TONES = ['error', 'warning', 'info'] as const;

function nextState(state: HudZoneState): HudZoneState {
  return state === 'expanded' ? 'compact' : 'expanded';
}

export function HudPreview({
  text,
  states,
  onChange,
  className,
}: {
  text: ComponentText;
  states: HudStates;
  onChange: (zone: HudZoneName, state: HudZoneState) => void;
  className?: string;
}) {
  const hud = text.hud;
  const toggle = (zone: HudZoneName) => (
    <IconButton
      icon={states[zone] === 'compact' ? 'restore' : 'minimize'}
      label={hud.toggleZone}
      surface="ghost"
      tone="neutral"
      onClick={() => onChange(zone, nextState(states[zone]))}
    />
  );
  return (
    <HudFrame
      className={className}
      label={hud.label}
      scene={<div className="nv-demo-hud-scene" aria-hidden="true" />}
    >
      <HudZone zone="status" state={states.status}>
        <Panel shape="bevel" surface="glass" tone="cyan" duo="magenta">
          <div className="nv-demo-hud-status" data-state={states.status}>
            <div className="nv-demo-hud-pair">
              <Text as="time" variant="value">
                {hud.time}
              </Text>
              {states.status === 'expanded' && (
                <Text variant="meta" tone="muted">
                  {hud.shop}
                </Text>
              )}
            </div>
            {toggle('status')}
            {states.status === 'expanded' && <Divider className="nv-demo-hud-rule" />}
            <div className="nv-demo-hud-pair">
              {states.status === 'expanded' && (
                <Text variant="label" tone="muted">
                  {hud.coinsLabel}
                </Text>
              )}
              <Text variant="value" tone="success">
                {states.status === 'expanded' ? hud.coins : `${hud.coins} ${hud.coinsLabel}`}
              </Text>
            </div>
            {states.status === 'expanded' && <NotificationBell count={2} label={hud.mailbox} />}
          </div>
        </Panel>
      </HudZone>
      <HudZone zone="launcher" state={states.launcher}>
        {states.launcher === 'compact' ? (
          <IconButton
            icon="chevron"
            label={hud.openLauncher}
            shape="notch"
            onClick={() => onChange('launcher', 'expanded')}
          />
        ) : (
          <>
            {LAUNCHER_ICONS.map((icon) => (
              <IconButton
                key={icon}
                icon={icon}
                label={hud.launcher[icon]}
                shape="bevel-all"
                tone={icon === 'gear' ? 'magenta' : 'cyan'}
              />
            ))}
            <IconButton
              icon="minimize"
              label={hud.toggleZone}
              shape="bevel-all"
              surface="glass"
              tone="neutral"
              onClick={() => onChange('launcher', 'compact')}
            />
          </>
        )}
      </HudZone>
      <HudZone zone="notices" state={states.notices}>
        <ToastStack
          label={hud.noticesLabel}
          closeLabel={hud.noticeClose}
          onDismiss={() => onChange('notices', 'compact')}
          items={hud.noticeSamples
            .slice(0, states.notices === 'compact' ? 1 : undefined)
            .map((message, index) => ({
              id: index,
              tone: HUD_NOTICE_TONES[index] ?? 'info',
              message,
            }))}
        />
      </HudZone>
      <HudZone zone="context-action" state={states['context-action']}>
        <KeyHint keyLabel="E" tone="accent" surface="glass">
          {hud.action}
        </KeyHint>
      </HudZone>
      <HudZone zone="state-bar" state={states['state-bar']}>
        <Panel
          className="nv-demo-hud-bar-panel"
          shape="bevel-all"
          surface="glass"
          tone="primary"
          duo="cyan"
        >
          <div className="nv-demo-hud-bar">
            {toggle('state-bar')}
            <Text variant="value" tone="warning">
              {hud.rentLeft}
            </Text>
            {states['state-bar'] === 'expanded' && (
              <>
                <Button size="sm" surface="glass" tone="cyan">
                  {hud.machineScreen}
                </Button>
                <Button size="sm" surface="neon" tone="danger">
                  {hud.endSession}
                </Button>
              </>
            )}
          </div>
        </Panel>
      </HudZone>
    </HudFrame>
  );
}

function HudDemo({ text, values }: DemoProps) {
  const [states, setStates] = useState<HudStates>(expandedHud);
  const wanted = values.zone ? { [values.zone]: values.state ?? 'expanded' } : {};
  const shown = { ...states, ...wanted } as HudStates;
  return (
    <div className="nv-demo-hud">
      <HudPreview
        text={text}
        states={shown}
        onChange={(zone, state) => setStates({ ...states, [zone]: state })}
      />
    </div>
  );
}

export const DEMOS: Record<string, (props: DemoProps) => ReactNode> = {
  hud: (props) => <HudDemo {...props} />,
  'edge-pointer': ({ text }) => (
    <div className="nv-demo-pointer nv-demo-hud-scene">
      <EdgePointer bearing={90} label={text.edgePointer} />
    </div>
  ),
  panel: ({ text, values }) => <QuestPanel text={text} values={values} />,
  button: ({ text, values }) => <Button {...variants(values)}>{text.buttonLabel}</Button>,
  icon: ({ text, values }) => (
    <IconButton {...variants(values)} icon="bell" label={text.icons.bell} />
  ),
  input: ({ text, values }) => (
    <TextField
      {...variants(values)}
      label={text.email}
      type="email"
      placeholder={text.emailPlaceholder}
      message={values.state === 'error' ? text.passwordError : undefined}
    />
  ),
  checkbox: ({ text }) => <Checkbox label={text.questDone} defaultChecked />,
  card: ({ text, values }) => <ShopDemo text={text} values={values} />,
  'key-hint': ({ text, values }) => (
    <KeyHint tone="accent" {...variants(values)} keyLabel="E">
      {text.interact}
    </KeyHint>
  ),
  keycap: () => <Keycap>E</Keycap>,
  action: ({ text }) => <ActionButton icon="run" label={text.actions.run} keyLabel="Shift" />,
  status: ({ text, values }) => <Status {...variants(values)}>{text.shopOpen}</Status>,
  meter: ({ text }) => <Meter value={0.64} label={text.level} />,
  avatar: ({ text, values }) => (
    <>
      <Avatar {...variants(values)} label={text.player} />
      <Avatar {...variants(values)} label={text.player} initials="NA" />
      <Avatar {...variants(values)} label={text.player} loading />
    </>
  ),
  profile: ({ text, values }) => <PlayerDemo text={text} values={values} />,
  'player-card': ({ text, values }) => (
    <>
      <PlayerCard
        {...variants(values)}
        name={text.playerCard.name}
        handle={text.playerCard.handle}
        avatar={{ label: text.playerCard.avatar, initials: text.playerCard.initials }}
        facts={[{ icon: 'calendar', label: text.playerCard.joined }]}
        actions={
          <>
            <Button size="sm" surface="glass" tone="cyan" icon="chat" disabled>
              {text.playerCard.message}
            </Button>
            <Button size="sm" surface="glass" tone="neutral" icon="userPlus" disabled>
              {text.playerCard.befriend}
            </Button>
          </>
        }
        note={text.playerCard.soon}
      />
      <PlayerCard
        {...variants(values)}
        name={text.playerCard.guest}
        handle={text.playerCard.guestHandle}
        avatar={{ label: text.playerCard.guest }}
      />
    </>
  ),
  'character-stage': ({ text, values }) => (
    <>
      <CharacterStage
        {...variants(values)}
        label={text.characterStage.label}
        emptyLabel={text.characterStage.empty}
        src={portraitImage}
        pedestal
        turn={{
          frames: Array.from({ length: 24 }, () => portraitImage),
          label: text.characterStage.turn,
          hint: text.characterStage.hint,
          playLabel: text.characterStage.play,
          pauseLabel: text.characterStage.pause,
          resetLabel: text.characterStage.reset,
        }}
      />
      <CharacterStage
        {...variants(values)}
        label={text.characterStage.label}
        emptyLabel={text.characterStage.empty}
        src={portraitImage}
      />
      <CharacterStage
        {...variants(values)}
        label={text.characterStage.label}
        emptyLabel={text.characterStage.empty}
        src={null}
      />
    </>
  ),
  dialog: (props) => <DialogDemo {...props} />,
  'confirm-dialog': (props) => <ConfirmDialogDemo {...props} />,
  'player-name': ({ text, values }) => (
    <PlayerName
      {...variants(values)}
      name={text.playerNameDemo.name}
      handle={text.playerNameDemo.handle}
    />
  ),
  overlay: ({ text }) => (
    <div className="nv-overlay-frame">
      <Overlay>
        <Toast shape="bevel">{text.toastSample}</Toast>
      </Overlay>
    </div>
  ),
  spinner: () => <Spinner />,
  heading: ({ text, values }) => <Heading {...variants(values)}>{text.headingSample}</Heading>,
  text: ({ text, values }) => <Text {...variants(values)}>{text.textSample}</Text>,
  subtitle: ({ text }) => (
    <Subtitle speaker={text.subtitleSpeaker} text={text.subtitleSample} lang="vi" />
  ),
  select: ({ text, values }) => (
    <Select
      {...variants(values)}
      label={text.selectLabel}
      defaultValue={text.selectOptions[1]}
      options={text.selectOptions.map((option) => ({ value: option, label: option }))}
    />
  ),
  switch: ({ text, values }) => (
    <Switch {...variants(values)} label={text.switchLabel} defaultChecked />
  ),
  'radio-group': ({ text, values }) => (
    <RadioGroup
      {...variants(values)}
      label={text.radioLabel}
      defaultValue={text.radioOptions[0]}
      options={text.radioOptions.map((option) => ({ value: option, label: option }))}
    />
  ),
  textarea: ({ text, values }) => (
    <Textarea
      {...variants(values)}
      label={text.textareaLabel}
      placeholder={text.textareaPlaceholder}
      message={values.state === 'error' ? text.passwordError : undefined}
    />
  ),
  search: (props) => <SearchDemo {...props} />,
  tooltip: ({ text, closed }) => (
    <Tooltip content={text.tooltipSample} defaultOpen={!closed}>
      <IconButton icon="bell" label={text.icons.bell} />
    </Tooltip>
  ),
  'tooltip-group': ({ text }) => (
    <TooltipGroup>
      {(['friends', 'bag', 'gear'] as const).map((icon) => (
        <Tooltip key={icon} content={text.icons[icon]}>
          <IconButton icon={icon} label={text.icons[icon]} />
        </Tooltip>
      ))}
    </TooltipGroup>
  ),
  'dropdown-menu': (props) => <MenuDemo {...props} />,
  tabs: ({ text }) => (
    <Tabs
      label={text.tabsLabel}
      items={TAB_KEYS.map((key) => ({
        value: key,
        label: text.tabs[key],
        content: <Text>{text.tabsBody[key]}</Text>,
      }))}
    />
  ),
  'segmented-control': ({ text }) => (
    <SegmentedControl
      label={text.segmentedLabel}
      defaultValue="week"
      options={SEGMENT_KEYS.map((key) => ({ value: key, label: text.segments[key] }))}
    />
  ),
  pagination: (props) => <PaginationDemo {...props} />,
  'toast-stack': (props) => <ToastStackDemo {...props} />,
  'color-swatch': ({ text }) => (
    <ColorSwatch
      label={text.swatchLabel}
      defaultValue="cyan"
      options={Object.entries(SWATCH_COLORS).map(([value, color]) => ({
        value,
        color,
        label: text.swatches[value as keyof typeof SWATCH_COLORS],
      }))}
    />
  ),
  'item-grid': ({ text, values }) => (
    <ItemGrid
      {...variants(values)}
      label={text.itemsLabel}
      lockedLabel={text.lockedLabel}
      items={OUTFIT.map((item) => ({
        id: item.id,
        icon: item.icon,
        locked: 'locked' in item,
        label: text.items[item.id],
      }))}
    />
  ),
  'media-image': ({ text }) => (
    <MediaImage src={portraitImage} alt={text.player} width={120} height={120} />
  ),
  'file-picker': ({ text, values }) => (
    <FilePicker
      {...variants(values)}
      label={text.fileLabel}
      buttonLabel={text.fileButton}
      accept="image/png,image/jpeg,image/webp"
      message={values.state === 'error' ? text.fileError : text.fileHint}
      onFile={() => undefined}
    />
  ),
  slider: ({ text }) => (
    <Slider
      label={text.sliderLabel}
      min={150}
      max={190}
      defaultValue={168}
      valueText={(value) => `${value} ${text.sliderUnit}`}
    />
  ),
  drawer: ({ text, values, closed }) => (
    <Drawer
      {...variants(values)}
      defaultOpen={!closed}
      title={text.drawerTitle}
      description={text.drawerDescription}
      closeLabel={text.drawerClose}
      trigger={
        <Button size="sm" surface="glass" tone="cyan" data-drawer-trigger>
          {text.drawerTrigger}
        </Button>
      }
    >
      <MachineDetails text={text} />
    </Drawer>
  ),
  accordion: ({ text }) => <MachineDetails text={text} />,
  table: ({ text, values }) => (
    <Table
      {...variants(values)}
      caption={text.tableCaption}
      empty={text.tableEmpty}
      rows={text.tableRows}
      rowKey={(row) => row.id}
      columns={TABLE_KEYS.map((key) => ({
        key,
        header: text.tableColumns[key],
        align: key === 'hours' ? ('end' as const) : undefined,
        cell: (row: (typeof text.tableRows)[number]) =>
          key === 'machine' ? row.id.toUpperCase() : row[key],
      }))}
    />
  ),
  breadcrumb: ({ text }) => (
    <Breadcrumb
      label={text.breadcrumbLabel}
      items={BREADCRUMB_KEYS.map((key, index) => ({
        label: text.breadcrumbItems[key],
        href: index < BREADCRUMB_KEYS.length - 1 ? '#components' : undefined,
      }))}
    />
  ),
  'number-stepper': ({ text }) => (
    <NumberStepper
      label={text.stepperLabel}
      min={1}
      max={8}
      defaultValue={2}
      decreaseLabel={text.decrease}
      increaseLabel={text.increase}
    />
  ),
  'notification-bell': ({ text }) => (
    <NotificationBell count={3} label={text.bellLabel} aria-haspopup="dialog" />
  ),
  chip: ({ text, values }) => (
    <Chip {...variants(values)} icon="monitor">
      {text.chips.open}
    </Chip>
  ),
  skeleton: ({ values }) => (
    <div className="nv-demo-skeleton" data-variant={values.variant}>
      <Skeleton {...variants(values)} />
    </div>
  ),
  'progress-bar': ({ text, values }) => (
    <ProgressBar {...variants(values)} label={text.progressLabel} value={64} />
  ),
  'empty-state': ({ text }) => (
    <EmptyState
      icon="mail"
      title={text.emptyTitle}
      message={text.emptyMessage}
      action={
        <Button size="sm" surface="glass" tone="cyan">
          {text.emptyAction}
        </Button>
      }
    />
  ),
  'brand-mark': ({ values }) => (
    <Button surface="glass" tone="neutral">
      <BrandMark brand={values.brand === 'github' ? 'github' : 'google'} />
      {values.brand === 'github' ? 'GitHub' : 'Google'}
    </Button>
  ),
  divider: ({ text, values }) => (
    <div className="nv-demo-divider" data-orientation={values.orientation}>
      <Text as="span" variant="meta">
        {text.dividerStart}
      </Text>
      <Divider {...variants(values)} />
      <Text as="span" variant="meta">
        {text.dividerEnd}
      </Text>
    </div>
  ),
  'text-link': ({ text, values }) => (
    <TextLink {...variants(values)} href="#components">
      {text.linkSample}
    </TextLink>
  ),
  popover: ({ text, closed }) => (
    <Popover
      defaultOpen={!closed}
      title={text.popoverTitle}
      trigger={
        <Button size="sm" surface="ghost">
          {text.popoverTrigger}
        </Button>
      }
    >
      {text.popoverBody}
    </Popover>
  ),
  badge: ({ text, values }) => <Badge {...variants(values)}>{text.badgeSample}</Badge>,
  alert: ({ text, values }) => <Alert {...variants(values)}>{text.alertSample}</Alert>,
  toast: ({ text, values }) => (
    <Toast shape="bevel" {...variants(values)}>
      {text.toastSample}
    </Toast>
  ),
  'list-item': ({ text, values }) => (
    <ul className="nv-demo-list">
      <ListItem state="unread" {...variants(values)}>
        <strong>{text.listTitle}</strong>
        <Text as="span" variant="meta">
          {text.listBody}
        </Text>
      </ListItem>
      <ListItem onActivate={() => undefined} activatePopup="dialog">
        <Avatar size="sm" label={text.player} initials="LA" />
        <PlayerName name={text.playerCard.name} handle={text.playerCard.handle} />
      </ListItem>
      <ListItem
        menu={{
          label: text.listMenu,
          title: text.playerCard.name,
          items: [
            {
              id: 'profile',
              icon: 'profile',
              label: text.listMenuProfile,
              onSelect: () => undefined,
            },
            { id: 'find', icon: 'locate', label: text.listMenuFind, onSelect: () => undefined },
            {
              id: 'chat',
              icon: 'chat',
              label: text.listMenuChatLabel,
              hint: text.listMenuSoon,
              disabled: true,
              onSelect: () => undefined,
            },
          ],
        }}
      >
        <Avatar size="sm" label={text.player} initials="LA" />
        <PlayerName name={text.playerCard.name} handle={text.playerCard.handle} />
      </ListItem>
    </ul>
  ),
  'group-nav': ({ text }) => (
    <GroupNav
      label={text.settings.groupsLabel}
      lockedLabel={text.settings.lockedLabel}
      items={(['graphics', 'interface', 'audio'] as const).map((key) => ({
        value: key,
        label: text.settings.groups[key].label,
        description: key === 'audio' ? undefined : text.settings.groups[key].description,
        locked: key === 'audio',
      }))}
    />
  ),
  'setting-row': ({ text }) => (
    <SettingRow
      label={text.settings.rows.shadows.label}
      description={text.settings.rows.shadows.description}
      control={({ labelId, descriptionId }) => (
        <Switch
          label=""
          tone="cyan"
          defaultChecked
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />
      )}
    />
  ),
  tile: ({ text }) => (
    <Tile>
      <Icon name="monitor" />
      {text.tileSample}
    </Tile>
  ),
};
