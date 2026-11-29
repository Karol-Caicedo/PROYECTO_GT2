import type { PrismaClient } from '../src/generated/prisma/client.js';

export const TEMPORARY_CAREER_NAMES = [
  'Carrera de ejemplo A',
  'Carrera de ejemplo B',
  'Carrera de ejemplo C',
] as const;

export async function seedCareers(
  prisma: PrismaClient,
): Promise<Map<string, string>> {
  const careers = new Map<string, string>();

  for (const name of TEMPORARY_CAREER_NAMES) {
    const career = await prisma.career.upsert({
      where: { name },
      update: { isActive: true },
      create: { name },
    });
    careers.set(name, career.id);
  }

  return careers;
}
