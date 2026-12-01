import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  // Fake demo school for local development only
  await prisma.school.upsert({
    where: { code: "1000000001" },
    update: {},
    create: { code: "1000000001", name: "โรงเรียนตัวอย่าง (ทดสอบ)" },
  });
  console.log("seeded demo school 1000000001");
}

main().finally(() => prisma.$disconnect());
