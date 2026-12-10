import type { RoomPeer } from '../state/shop-slice.ts';
import { foldText } from './fold-text.ts';

export type PeopleGroup = 'all' | 'accounts' | 'guests';

export interface RosterEntry {
  readonly peer: RoomPeer;
  readonly name: string;
  readonly username: string | null;
}

export interface RosterFilter {
  readonly query: string;
  readonly group: PeopleGroup;
}

function inGroup(peer: RoomPeer, group: PeopleGroup): boolean {
  if (group === 'accounts') return peer.account;
  if (group === 'guests') return !peer.account;
  return true;
}

function matches(entry: RosterEntry, query: string): boolean {
  if (query === '') return true;
  if (query.startsWith('@')) return foldText(entry.username ?? '').startsWith(query.slice(1));
  return foldText(entry.name).includes(query) || foldText(entry.username ?? '').includes(query);
}

function byDistance(first: RosterEntry, second: RosterEntry): number {
  const a = first.peer.distance ?? Number.POSITIVE_INFINITY;
  const b = second.peer.distance ?? Number.POSITIVE_INFINITY;
  if (a !== b) return a - b;
  return (
    first.name.localeCompare(second.name, 'vi') ||
    first.peer.playerId.localeCompare(second.peer.playerId, 'en')
  );
}

export function shownPeople(entries: readonly RosterEntry[], filter: RosterFilter): RosterEntry[] {
  const query = foldText(filter.query);
  return entries
    .filter((entry) => inGroup(entry.peer, filter.group) && matches(entry, query))
    .sort(byDistance);
}

export function keepingOrder(
  rows: readonly RosterEntry[],
  previous: readonly string[],
): RosterEntry[] {
  const rank = (row: RosterEntry) => {
    const index = previous.indexOf(row.peer.playerId);
    return index === -1 ? previous.length : index;
  };
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => rank(a.row) - rank(b.row) || a.index - b.index)
    .map(({ row }) => row);
}
