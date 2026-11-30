import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const permission = await prisma.permission.upsert({
    where: { name: "copy_writer.social_report" },
    update: { module: "copy_writer", label: "Sub-menu: Social Media Report Copy Writer" },
    create: { name: "copy_writer.social_report", module: "copy_writer", label: "Sub-menu: Social Media Report Copy Writer" },
  });
  const roles = await prisma.role.findMany({ where: { name: { in: ["Copy Writer"] } } });
  for (const role of roles) {
    await prisma.rolePermission.upsert({
      where: { role_id_permission_id: { role_id: role.id, permission_id: permission.id } },
      update: {},
      create: { role_id: role.id, permission_id: permission.id },
    });
  }
  console.log(`Social Media Report access synced for: ${roles.map((role) => role.name).join(", ") || "no matching roles"}`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
