export interface Placement {
  readonly playerId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface RosterHooks<Actor> {
  create(person: Placement): Actor;
  place(actor: Actor, person: Placement): void;
  remove(actor: Actor): void;
}

export interface Roster<Actor> {
  sync(people: readonly Placement[]): void;
  clear(): void;
  rebuild(): void;
  actors(): Iterable<Actor>;
}

export function createRoster<Actor>(hooks: RosterHooks<Actor>): Roster<Actor> {
  const actors = new Map<string, Actor>();
  let latest: readonly Placement[] = [];
  const sync = (people: readonly Placement[]) => {
    latest = people;
    const present = new Set(people.map((person) => person.playerId));
    for (const [playerId, actor] of actors) {
      if (present.has(playerId)) continue;
      hooks.remove(actor);
      actors.delete(playerId);
    }
    for (const person of people) {
      const actor = actors.get(person.playerId);
      if (actor) hooks.place(actor, person);
      else actors.set(person.playerId, hooks.create(person));
    }
  };
  return {
    sync,
    clear() {
      for (const actor of actors.values()) hooks.remove(actor);
      actors.clear();
    },
    rebuild() {
      sync(latest);
    },
    actors: () => actors.values(),
  };
}
