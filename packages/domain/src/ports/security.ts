/** Encrypts small secrets at rest (TOTP seeds). Output is self-describing and includes the IV and tag. */
export type SecretBox = { seal(plain: string): string; open(sealed: string): string };

export type Totp = {
  newSecret(): string;
  /** Returns the matched time step (for replay protection) or null. Accepts ±1 step of clock drift. */
  verify(secret: string, code: string, at: Date): bigint | null;
  uri(secret: string, accountLabel: string): string;
};

/** Random bearer tokens (invitations); only the hash is stored. */
export type Tokens = { random(): string; hash(token: string): string };
