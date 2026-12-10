export interface Placement {
  readonly playerId: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface RosterHooks<Actor, Person extends Placement = Placement> {
  create(person: Person): Actor;
  place(actor: Actor, person: Person): void;
  remove(actor: Actor): void;
}

export interface Roster<Actor, Person extends Placement = Placement> {
  sync(people: readonly Person[]): void;
  clear(): void;
  rebuild(): void;
  actors(): Iterable<Actor>;
}

export function createRoster<Actor, Person extends Placement = Placement>(
  hooks: RosterHooks<Actor, Person>,
): Roster<Actor, Person> {
  const actors = new Map<string, Actor>();
  let latest: readonly Person[] = [];
  const sync = (people: readonly Person[]) => {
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
