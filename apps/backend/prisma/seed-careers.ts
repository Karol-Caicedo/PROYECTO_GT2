import type { PrismaClient } from '../src/generated/prisma/client.js';

export const DEFAULT_CAREERS = [
  { code: 'ING-SIS', name: 'Ingeniería de Sistemas' },
  { code: 'ADM-EMP', name: 'Administración de Empresas' },
  { code: 'AGRO', name: 'Agronomía' },
] as const;

export const TEMPORARY_CAREER_NAMES = DEFAULT_CAREERS.map((c) => c.name);

export async function seedCareers(
  prisma: PrismaClient,
): Promise<Map<string, string>> {
  const careers = new Map<string, string>();

  for (const item of DEFAULT_CAREERS) {
    const career = await prisma.career.upsert({
      where: { name: item.name },
      update: { code: item.code, isActive: true },
      create: { code: item.code, name: item.name },
    });
    careers.set(item.name, career.id);
  }

  return careers;
}
