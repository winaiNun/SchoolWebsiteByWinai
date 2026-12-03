// Local development seed. Accounts come from .env (SEED_*), never real data.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createCredentialUser, schoolUsername } from "../src/core/auth/users";
import { seedGeo } from "../scripts/seed-geo";

// Seed runs as the table owner (bypasses RLS)
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL! }),
});

const DEMO_CODE = "1000000001";

async function main() {
  const geo = await seedGeo(prisma);
  console.log(`geo: ${geo.provinces} provinces, ${geo.subdistricts} subdistricts`);

  const school = await prisma.school.upsert({
    where: { code: DEMO_CODE },
    update: {},
    create: { code: DEMO_CODE, name: "โรงเรียนตัวอย่าง (ทดสอบ)" },
  });

  const saEmail = process.env.SEED_SUPERADMIN_EMAIL;
  const saPassword = process.env.SEED_SUPERADMIN_PASSWORD;
  if (saEmail && saPassword && !(await prisma.user.findUnique({ where: { email: saEmail } }))) {
    await createCredentialUser(prisma, { name: "Super Admin", email: saEmail, password: saPassword, platformRole: "superadmin" });
    console.log(`super admin: ${saEmail}`);
  }

  const adminPassword = process.env.SEED_SCHOOL_ADMIN_PASSWORD;
  const username = schoolUsername(DEMO_CODE, "admin");
  if (adminPassword && !(await prisma.user.findUnique({ where: { username } }))) {
    const user = await createCredentialUser(prisma, { name: "แอดมินโรงเรียนตัวอย่าง", username, password: adminPassword });
    await prisma.membership.create({ data: { userId: user.id, schoolId: school.id, role: "SCHOOL_ADMIN" } });
    console.log(`school admin: /${DEMO_CODE}/login  user "admin"`);
  }
}

main().finally(() => prisma.$disconnect());
