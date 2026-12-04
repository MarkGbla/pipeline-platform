export type PlatformRole = 'ADMIN' | 'REVIEWER';

/** Who is acting. Agent actors carry a fixed capability allowlist and can never approve, pay, admit, certify or submit. */
export type Actor =
  | { kind: 'anonymous' }
  | { kind: 'user'; userId: string; platformRoles: readonly PlatformRole[] }
  | { kind: 'system'; name: string }
  | { kind: 'agent'; agentName: string; onBehalfOfUserId?: string; capabilities: readonly string[] };

export const ANONYMOUS: Actor = { kind: 'anonymous' };
