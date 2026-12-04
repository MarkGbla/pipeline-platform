import { ConflictError } from './errors';

export type StateMachine<S extends string> = { name: string; transitions: Readonly<Record<S, readonly S[]>> };

export function defineStateMachine<S extends string>(
  name: string,
  transitions: Record<S, readonly S[]>,
): StateMachine<S> {
  return { name, transitions };
}

export function canTransition<S extends string>(m: StateMachine<S>, from: S, to: S): boolean {
  return m.transitions[from].includes(to);
}

export function assertTransition<S extends string>(m: StateMachine<S>, from: S, to: S): void {
  if (!canTransition(m, from, to))
    throw new ConflictError(`${m.name}.invalid_transition`, `${m.name}: ${from} → ${to} is not allowed`);
}
