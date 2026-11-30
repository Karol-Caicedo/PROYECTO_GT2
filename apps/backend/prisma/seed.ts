import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  Role,
  UserStatus,
} from '../src/generated/prisma/client.js';
import { seedCareers, TEMPORARY_CAREER_NAMES } from './seed-careers.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL es obligatorio para ejecutar el seed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DEMO_PASSWORD = 'Pasantias2026!';
const STUDENT_PASSWORD = 'Estudiante2026!';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

function getCareerId(careers: Map<string, string>, name: string): string {
  const careerId = careers.get(name);

  if (!careerId) {
    throw new Error(`No se encontró la carrera temporal "${name}"`);
  }

  return careerId;
}

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    console.log(
      'Seed omitido: los datos demo solo se cargan con NODE_ENV=development.',
    );
    return;
  }

  const [adminHash, studentHash] = await Promise.all([
    argon2.hash(DEMO_PASSWORD, ARGON2_OPTIONS),
    argon2.hash(STUDENT_PASSWORD, ARGON2_OPTIONS),
  ]);

  const careers = await seedCareers(prisma);
  const careerA = getCareerId(careers, TEMPORARY_CAREER_NAMES[0]);
  const careerB = getCareerId(careers, TEMPORARY_CAREER_NAMES[1]);

  const admin = await prisma.user.upsert({
    where: { email: 'docente.practicas@gmail.com' },
    update: {
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      code: 'ADM-001',
      fullName: 'Docente de Prácticas',
      status: UserStatus.ACTIVE,
      disabledAt: null,
      disabledById: null,
    },
    create: {
      email: 'docente.practicas@gmail.com',
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      code: 'ADM-001',
      fullName: 'Docente de Prácticas',
    },
  });

  const careerAdminDefs = [
    {
      email: 'admin.carrera.a@gmail.com',
      code: 'CADM-A',
      fullName: 'Admin Carrera A',
      careerIds: [careerA],
    },
    {
      email: 'admin.carrera.b@gmail.com',
      code: 'CADM-B',
      fullName: 'Admin Carrera B',
      careerIds: [careerB],
    },
    {
      email: 'admin.carreras.ab@gmail.com',
      code: 'CADM-AB',
      fullName: 'Admin Carreras A y B',
      careerIds: [careerA, careerB],
    },
  ];

  for (const def of careerAdminDefs) {
    const scopedAdmin = await prisma.user.upsert({
      where: { email: def.email },
      update: {
        passwordHash: adminHash,
        role: Role.CAREER_ADMIN,
        code: def.code,
        fullName: def.fullName,
        status: UserStatus.ACTIVE,
        disabledAt: null,
        disabledById: null,
      },
      create: {
        email: def.email,
        passwordHash: adminHash,
        role: Role.CAREER_ADMIN,
        code: def.code,
        fullName: def.fullName,
      },
    });

    await prisma.adminCareerScope.deleteMany({
      where: { userId: scopedAdmin.id },
    });
    await prisma.adminCareerScope.createMany({
      data: def.careerIds.map((careerId) => ({
        userId: scopedAdmin.id,
        careerId,
        createdBy: admin.id,
      })),
    });
  }

  const student1 = await prisma.user.upsert({
    where: { email: 'ana.torres@gmail.com' },
    update: {
      passwordHash: studentHash,
      role: Role.STUDENT,
      code: 'EST-001',
      fullName: 'Ana Torres',
      status: UserStatus.ACTIVE,
      disabledAt: null,
      disabledById: null,
    },
    create: {
      email: 'ana.torres@gmail.com',
      passwordHash: studentHash,
      role: Role.STUDENT,
      code: 'EST-001',
      fullName: 'Ana Torres',
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'luis.ramirez@gmail.com' },
    update: {
      passwordHash: studentHash,
      role: Role.STUDENT,
      code: 'EST-002',
      fullName: 'Luis Ramírez',
      status: UserStatus.ACTIVE,
      disabledAt: null,
      disabledById: null,
    },
    create: {
      email: 'luis.ramirez@gmail.com',
      passwordHash: studentHash,
      role: Role.STUDENT,
      code: 'EST-002',
      fullName: 'Luis Ramírez',
    },
  });

  await prisma.student.upsert({
    where: { userId: student1.id },
    update: { careerId: careerA, phone: '999111222' },
    create: { userId: student1.id, careerId: careerA, phone: '999111222' },
  });

  await prisma.student.upsert({
    where: { userId: student2.id },
    update: { careerId: careerB, phone: '999333444' },
    create: { userId: student2.id, careerId: careerB, phone: '999333444' },
  });

  await prisma.vacancy.upsert({
    where: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    update: {
      companyName: 'TechAndes S.A.C.',
      description:
        'Practicante de Desarrollo Backend: apoyo en el desarrollo de APIs con Node.js y PostgreSQL bajo supervisión del equipo de ingeniería.',
      careerId: careerA,
      isArchived: false,
      archivedAt: null,
      createdById: admin.id,
    },
    create: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      companyName: 'TechAndes S.A.C.',
      description:
        'Practicante de Desarrollo Backend: apoyo en el desarrollo de APIs con Node.js y PostgreSQL bajo supervisión del equipo de ingeniería.',
      careerId: careerA,
      isArchived: false,
      createdById: admin.id,
    },
  });

  await prisma.vacancy.upsert({
    where: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
    update: {
      companyName: 'Banco del Pacífico',
      description:
        'Practicante de Análisis Financiero: análisis de indicadores financieros y elaboración de reportes para la gerencia de riesgos.',
      careerId: careerB,
      isArchived: false,
      archivedAt: null,
      createdById: admin.id,
    },
    create: {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      companyName: 'Banco del Pacífico',
      description:
        'Practicante de Análisis Financiero: análisis de indicadores financieros y elaboración de reportes para la gerencia de riesgos.',
      careerId: careerB,
      isArchived: false,
      createdById: admin.id,
    },
  });

  await prisma.vacancy.upsert({
    where: { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' },
    update: {
      companyName: 'Consultora Horizonte',
      description:
        'Practicante de Datos y Automatización: construcción de tableros de control y automatización de procesos internos con Python y SQL.',
      careerId: careerA,
      isArchived: false,
      archivedAt: null,
      createdById: admin.id,
    },
    create: {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      companyName: 'Consultora Horizonte',
      description:
        'Practicante de Datos y Automatización: construcción de tableros de control y automatización de procesos internos con Python y SQL.',
      careerId: careerA,
      isArchived: false,
      createdById: admin.id,
    },
  });

  console.log('Seed de desarrollo completado.');
  console.log(`Admin: ${admin.email}`);
  console.log(`Estudiantes: ${student1.email}, ${student2.email}`);
  console.log(
    `Carreras temporales: ${TEMPORARY_CAREER_NAMES.join(', ')}. Reemplazar en prisma/seed-careers.ts.`,
  );
  console.log(
    'Credenciales demo solo para desarrollo. Cambiar antes de usar datos reales.',
  );
}

main()
  .catch((error: unknown) => {
    console.error('Error al ejecutar el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
