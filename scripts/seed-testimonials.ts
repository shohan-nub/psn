import { config as loadEnv } from "dotenv";
import { eq } from "drizzle-orm";
import { closeDatabasePool, getDb } from "../src/db/client";
import {
  testimonials,
  type TestimonialCategory,
  type TestimonialMarqueeRow,
} from "../src/db/schema";
import { testimonialRows } from "../src/data/testimonials";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

function mapLegacyDiscipline(discipline: string): TestimonialCategory {
  switch (discipline) {
    case "Brand Film":
      return "Brand Film";
    case "Commercial":
      return "Product Commercial";
    case "Paid Social":
      return "Paid Social";
    case "Creative Direction":
      return "Creative Direction";
    default:
      return "General";
  }
}

const ROW_KEYS: readonly TestimonialMarqueeRow[] = ["row_1", "row_2", "row_3"];

async function main() {
  const db = getDb();

  let inserted = 0;
  let skipped = 0;
  let globalOrder = 1;

  for (let rowIdx = 0; rowIdx < testimonialRows.length; rowIdx += 1) {
    const rowItems = testimonialRows[rowIdx] ?? [];
    const marqueeRow = ROW_KEYS[rowIdx] ?? "auto";

    for (const item of rowItems) {
      const [existing] = await db
        .select({ id: testimonials.id })
        .from(testimonials)
        .where(eq(testimonials.sourceKey, item.id))
        .limit(1);

      if (existing) {
        skipped += 1;
        globalOrder += 1;
        continue;
      }

      const [rolePart, companyPart] = item.designation
        .split("·")
        .map((part) => part.trim());

      await db.insert(testimonials).values({
        sourceKey: item.id,
        reviewerName: item.name,
        reviewerRole: rolePart || "Client Role Placeholder",
        companyName: companyPart || "Company Placeholder",
        reviewText: item.quote,
        category: mapLegacyDiscipline(item.discipline),
        rating: Math.max(1, Math.min(5, Math.round(item.rating))),
        profileMediaId: null,
        marqueeRow,
        displayOrder: globalOrder,
        isActive: true,
        isFeatured: false,
        isPlaceholder: true,
        isVerified: false,
      });

      inserted += 1;
      globalOrder += 1;
    }
  }

  console.log(
    `PSN Studio testimonials seed complete: ${inserted} imported, ${skipped} already present.`,
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed testimonials:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });
