import "server-only";
import { hash, verify, type Options } from "@node-rs/argon2";

// Argon2id = 2 per @node-rs/argon2 Algorithm enum (avoids ambient const enum under isolatedModules).
const ARGON2_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 65_536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash(
      "psn-constant-time-dummy-password-verification",
      ARGON2_OPTIONS,
    );
  }
  return dummyHashPromise;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  plainPassword: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Executes a full Argon2id verification against a cached dummy hash so invalid
 * or inactive email login attempts take the same wall-clock time as real
 * password checks (mitigates email-enumeration timing attacks).
 */
export async function verifyDummyPassword(
  plainPassword: string,
): Promise<void> {
  try {
    const dummy = await getDummyHash();
    await verify(dummy, plainPassword);
  } catch {
    // intentionally ignored
  }
}
