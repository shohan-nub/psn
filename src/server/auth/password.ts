import "server-only";
import { hash, verify, type Options } from "@node-rs/argon2";

// Argon2id = 2 per @node-rs/argon2 Algorithm enum (avoids ambient const enum under isolatedModules).
const ARGON2_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 65_536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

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
