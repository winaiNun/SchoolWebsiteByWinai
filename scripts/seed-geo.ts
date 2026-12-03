/**
 * Loads Thai provinces / districts / subdistricts (+ postcodes) from data/geo/thai-geo.json.
 * Safe to run again: existing codes are updated, new ones added. Runs as the table owner.
 *   npm run db:seed:geo
 * Source: github.com/kongvut/thai-province-data (MIT) — refresh the JSON from there when it changes.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

type Geo = {
  provinces: [number, string, string][];
  districts: [number, number, string, string][];
  subdistricts: [number, number, string, string, string | null][];
};

export async function seedGeo(prisma: PrismaClient) {
  const geo: Geo = JSON.parse(readFileSync(join(process.cwd(), "data/geo/thai-geo.json"), "utf8"));
  const upsert = async (table: string, cols: string[], rows: unknown[][]) => {
    // one multi-row INSERT … ON CONFLICT per chunk (7k rows in a few statements)
    for (let i = 0; i < rows.length; i += 1000) {
      const chunk = rows.slice(i, i + 1000);
      const values = chunk.map((_, r) => `(${cols.map((__, c) => `$${r * cols.length + c + 1}`).join(",")})`).join(",");
      const set = cols.slice(1).map((c) => `"${c}" = EXCLUDED."${c}"`).join(",");
      await prisma.$executeRawUnsafe(
        `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES ${values} ON CONFLICT ("code") DO UPDATE SET ${set}`,
        ...chunk.flat(),
      );
    }
  };
  await upsert("provinces", ["code", "name_th", "name_en"], geo.provinces);
  await upsert("districts", ["code", "province_code", "name_th", "name_en"], geo.districts);
  await upsert("subdistricts", ["code", "district_code", "name_th", "name_en", "postcode"], geo.subdistricts);
  return { provinces: geo.provinces.length, districts: geo.districts.length, subdistricts: geo.subdistricts.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed-geo.ts")) {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }),
  });
  seedGeo(prisma)
    .then((n) => console.log(`geo: ${n.provinces} provinces, ${n.districts} districts, ${n.subdistricts} subdistricts`))
    .finally(() => prisma.$disconnect());
}
