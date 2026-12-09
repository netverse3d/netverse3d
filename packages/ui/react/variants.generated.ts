export interface PanelVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export interface ButtonVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
  size?: 'md' | 'sm' | 'lg';
  state?: 'idle' | 'pending' | 'disabled';
}

export interface IconButtonVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
  size?: 'md' | 'lg';
}

export interface TextFieldVariants {
  state?: 'idle' | 'error' | 'disabled';
}

export type CheckboxVariants = Record<never, never>;

export interface ShopCardVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export interface KeyHintVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export type KeycapVariants = Record<never, never>;

export type ActionButtonVariants = Record<never, never>;

export interface StatusVariants {
  tone?: 'success' | 'warning' | 'danger';
}

export type MeterVariants = Record<never, never>;

export interface AvatarVariants {
  size?: 'md' | 'sm' | 'lg';
}

export interface PlayerBadgeVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export interface PlayerNameVariants {
  size?: 'md' | 'lg';
}

export interface PlayerCardVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export interface CharacterStageVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
  size?: 'md' | 'lg';
}

export interface DialogVariants {
  size?: 'md' | 'lg' | 'xl';
}

export interface ConfirmDialogVariants {
  tone?: 'primary' | 'danger';
}

export type OverlayVariants = Record<never, never>;

export type SpinnerVariants = Record<never, never>;

export interface HeadingVariants {
  level?: '2' | '1' | '3';
}

export interface TextVariants {
  variant?: 'body' | 'meta' | 'label' | 'value';
  tone?: 'default' | 'muted' | 'info' | 'success' | 'warning' | 'error' | 'highlight';
}

export type SubtitleVariants = Record<never, never>;

export interface SelectVariants {
  state?: 'idle' | 'disabled';
}

export interface SwitchVariants {
  tone?: 'accent' | 'cyan' | 'magenta' | 'success';
}

export interface RadioGroupVariants {
  direction?: 'column' | 'row';
}

export interface TextareaVariants {
  state?: 'idle' | 'error' | 'disabled';
}

export interface SearchFieldVariants {
  state?: 'idle' | 'disabled';
  caption?: 'shown' | 'hidden';
}

export type TooltipVariants = Record<never, never>;

export type TooltipGroupVariants = Record<never, never>;

export type DropdownMenuVariants = Record<never, never>;

export type PopoverVariants = Record<never, never>;

export type TabsVariants = Record<never, never>;

export type GroupNavVariants = Record<never, never>;

export type SettingRowVariants = Record<never, never>;

export type SegmentedControlVariants = Record<never, never>;

export type PaginationVariants = Record<never, never>;

export interface TextLinkVariants {
  tone?: 'cyan' | 'accent';
}

export interface ChipVariants {
  tone?: 'neutral' | 'accent' | 'cyan' | 'magenta';
}

export interface SkeletonVariants {
  variant?: 'line' | 'block' | 'avatar';
}

export interface ProgressBarVariants {
  tone?: 'accent' | 'success' | 'warning';
}

export interface EmptyStateVariants {
  tone?: 'cyan' | 'magenta' | 'warning' | 'danger';
}

export interface BrandMarkVariants {
  brand?: 'google' | 'github';
}

export interface DividerVariants {
  orientation?: 'horizontal' | 'vertical';
}

export type ToastStackVariants = Record<never, never>;

export type NotificationBellVariants = Record<never, never>;

export type ColorSwatchVariants = Record<never, never>;

export type MediaImageVariants = Record<never, never>;

export interface FilePickerVariants {
  state?: 'idle' | 'error' | 'success';
}

export interface ItemGridVariants {
  size?: 'md' | 'lg';
  scroll?: 'none' | 'rows';
}

export type SliderVariants = Record<never, never>;

export type NumberStepperVariants = Record<never, never>;

export interface DrawerVariants {
  side?: 'right' | 'left';
  size?: 'md' | 'lg';
}

export type AccordionVariants = Record<never, never>;

export interface TableVariants {
  density?: 'comfortable' | 'compact';
}

export type BreadcrumbVariants = Record<never, never>;

export interface BadgeVariants {
  tone?: 'accent' | 'highlight' | 'magenta';
}

export interface AlertVariants {
  tone?: 'error' | 'warning' | 'info' | 'success';
}

export interface ToastVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export interface ListItemVariants {
  state?: 'read' | 'unread';
}

export type TileVariants = Record<never, never>;

export type HudFrameVariants = Record<never, never>;

export interface HudZoneVariants {
  zone?: 'status' | 'context-action' | 'launcher' | 'state-bar' | 'notices';
  state?: 'expanded' | 'compact' | 'hidden';
}

export interface EdgePointerVariants {
  shape?: 'bevel' | 'bevel-all' | 'notch' | 'round' | 'pill' | 'hex';
  cut?: 'md' | 'sm' | 'lg';
  tone?: 'accent' | 'primary' | 'magenta' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';
  duo?: 'none' | 'magenta' | 'cyan';
  surface?: 'glass' | 'solid' | 'neon' | 'filled' | 'ghost';
  glow?: 'soft' | 'none' | 'strong';
}

export const VARIANTS = {
  Panel: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  Button: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"],"size":["md","sm","lg"],"state":["idle","pending","disabled"]},
  IconButton: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"],"size":["md","lg"]},
  TextField: {"state":["idle","error","disabled"]},
  Checkbox: {},
  ShopCard: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  KeyHint: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  Keycap: {},
  ActionButton: {},
  Status: {"tone":["success","warning","danger"]},
  Meter: {},
  Avatar: {"size":["md","sm","lg"]},
  PlayerBadge: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  PlayerName: {"size":["md","lg"]},
  PlayerCard: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  CharacterStage: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"],"size":["md","lg"]},
  Dialog: {"size":["md","lg","xl"]},
  ConfirmDialog: {"tone":["primary","danger"]},
  Overlay: {},
  Spinner: {},
  Heading: {"level":["2","1","3"]},
  Text: {"variant":["body","meta","label","value"],"tone":["default","muted","info","success","warning","error","highlight"]},
  Subtitle: {},
  Select: {"state":["idle","disabled"]},
  Switch: {"tone":["accent","cyan","magenta","success"]},
  RadioGroup: {"direction":["column","row"]},
  Textarea: {"state":["idle","error","disabled"]},
  SearchField: {"state":["idle","disabled"],"caption":["shown","hidden"]},
  Tooltip: {},
  TooltipGroup: {},
  DropdownMenu: {},
  Popover: {},
  Tabs: {},
  GroupNav: {},
  SettingRow: {},
  SegmentedControl: {},
  Pagination: {},
  TextLink: {"tone":["cyan","accent"]},
  Chip: {"tone":["neutral","accent","cyan","magenta"]},
  Skeleton: {"variant":["line","block","avatar"]},
  ProgressBar: {"tone":["accent","success","warning"]},
  EmptyState: {"tone":["cyan","magenta","warning","danger"]},
  BrandMark: {"brand":["google","github"]},
  Divider: {"orientation":["horizontal","vertical"]},
  ToastStack: {},
  NotificationBell: {},
  ColorSwatch: {},
  MediaImage: {},
  FilePicker: {"state":["idle","error","success"]},
  ItemGrid: {"size":["md","lg"],"scroll":["none","rows"]},
  Slider: {},
  NumberStepper: {},
  Drawer: {"side":["right","left"],"size":["md","lg"]},
  Accordion: {},
  Table: {"density":["comfortable","compact"]},
  Breadcrumb: {},
  Badge: {"tone":["accent","highlight","magenta"]},
  Alert: {"tone":["error","warning","info","success"]},
  Toast: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
  ListItem: {"state":["read","unread"]},
  Tile: {},
  HudFrame: {},
  HudZone: {"zone":["status","context-action","launcher","state-bar","notices"],"state":["expanded","compact","hidden"]},
  EdgePointer: {"shape":["bevel","bevel-all","notch","round","pill","hex"],"cut":["md","sm","lg"],"tone":["accent","primary","magenta","cyan","success","warning","danger","neutral"],"duo":["none","magenta","cyan"],"surface":["glass","solid","neon","filled","ghost"],"glow":["soft","none","strong"]},
} as const;
