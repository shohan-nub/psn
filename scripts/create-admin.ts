import { config as loadEnv } from "dotenv";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { hash } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { closeDatabasePool, getDb } from "../src/db/client";
import { adminUsers } from "../src/db/schema";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

async function promptHidden(question: string): Promise<string> {
  if (!input.isTTY) {
    const rl = readline.createInterface({ input, output });
    const answer = await rl.question(question);
    rl.close();
    return answer.trim();
  }

  return new Promise((resolve) => {
    output.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");

    let value = "";
    const onData = (ch: string) => {
      if (ch === "\r" || ch === "\n" || ch === "\u0004") {
        input.setRawMode(false);
        input.pause();
        input.removeListener("data", onData);
        output.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        input.setRawMode(false);
        output.write("\nAborted.\n");
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          output.write("\b \b");
        }
      } else {
        value += ch;
        output.write("*");
      }
    };

    input.on("data", onData);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const updateExisting = Boolean(args.update);

  let email =
    (typeof args.email === "string" ? args.email : process.env.ADMIN_EMAIL) ??
    "";
  let name =
    (typeof args.name === "string" ? args.name : process.env.ADMIN_NAME) ?? "";
  let password =
    (typeof args.password === "string"
      ? args.password
      : process.env.ADMIN_PASSWORD) ?? "";

  if (!email || !name) {
    const rl = readline.createInterface({ input, output });
    if (!email) {
      email = (await rl.question("Admin email: ")).trim();
    }
    if (!name) {
      name = (await rl.question("Admin display name: ")).trim();
    }
    rl.close();
  }

  if (!password) {
    password = await promptHidden("Admin password (min 10 chars): ");
    const confirm = await promptHidden("Confirm password: ");
    if (password !== confirm) {
      console.error("Error: Passwords do not match.");
      process.exitCode = 1;
      return;
    }
  }

  email = email.trim().toLowerCase();
  name = name.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("Error: A valid admin email address is required.");
    process.exitCode = 1;
    return;
  }

  if (name.length < 2) {
    console.error("Error: Admin name must be at least 2 characters.");
    process.exitCode = 1;
    return;
  }

  if (password.length < 10) {
    console.error("Error: Password must be at least 10 characters long.");
    process.exitCode = 1;
    return;
  }

  const passwordHash = await hash(password, {
    algorithm: 2, // Argon2id
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1,
  });

  const db = getDb();
  const [existing] = await db
    .select({ id: adminUsers.id, email: adminUsers.email })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing) {
    if (!updateExisting) {
      console.error(
        `Admin account "${email}" already exists (id=${existing.id}). Re-run with --update to reset password/name.`,
      );
      process.exitCode = 1;
      return;
    }

    await db
      .update(adminUsers)
      .set({
        name,
        passwordHash,
        isActive: true,
      })
      .where(eq(adminUsers.id, existing.id));

    console.log(
      `Updated admin user "${email}" (id=${existing.id}) with fresh Argon2id hash.`,
    );
    return;
  }

  const [result] = await db.insert(adminUsers).values({
    email,
    name,
    passwordHash,
    role: "admin",
    isActive: true,
  });

  console.log(
    `Created PSN Studio administrator "${email}" (id=${result.insertId}).`,
  );
}

main()
  .catch((err) => {
    console.error("Failed to create admin user:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });
