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

const COMPANY_TECH_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_BANK_ID = '22222222-2222-4222-8222-222222222222';
const COMPANY_CONSULTING_ID = '33333333-3333-4333-8333-333333333333';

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
      role: Role.ADMIN,
      code: 'ADM-001',
      fullName: 'Docente de Prácticas',
      status: UserStatus.ACTIVE,
      disabledAt: null,
      disabledById: null,
    },
    create: {
      email: 'docente.practicas@gmail.com',
      passwordHash: adminHash,
      role: Role.ADMIN,
      code: 'ADM-001',
      fullName: 'Docente de Prácticas',
    },
  });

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

  await prisma.company.upsert({
    where: { id: COMPANY_TECH_ID },
    update: {
      name: 'TechAndes S.A.C.',
      contactName: 'María Quispe',
      contactEmail: 'rrhh@techandes.example',
      phone: '01-555-1000',
      address: 'Av. Javier Prado 1234, Lima',
      isActive: true,
    },
    create: {
      id: COMPANY_TECH_ID,
      name: 'TechAndes S.A.C.',
      contactName: 'María Quispe',
      contactEmail: 'rrhh@techandes.example',
      phone: '01-555-1000',
      address: 'Av. Javier Prado 1234, Lima',
    },
  });

  await prisma.company.upsert({
    where: { id: COMPANY_BANK_ID },
    update: {
      name: 'Banco del Pacífico',
      contactName: 'Carlos Mendoza',
      contactEmail: 'talento@bancopacifico.example',
      phone: '01-555-2000',
      address: 'Av. República de Panamá 5678, Lima',
      isActive: true,
    },
    create: {
      id: COMPANY_BANK_ID,
      name: 'Banco del Pacífico',
      contactName: 'Carlos Mendoza',
      contactEmail: 'talento@bancopacifico.example',
      phone: '01-555-2000',
      address: 'Av. República de Panamá 5678, Lima',
    },
  });

  await prisma.company.upsert({
    where: { id: COMPANY_CONSULTING_ID },
    update: {
      name: 'Consultora Horizonte',
      contactName: 'Lucía Fernández',
      contactEmail: 'practicas@horizonte.example',
      phone: '01-555-3000',
      address: 'Calle Los Cedros 432, San Isidro',
      isActive: true,
    },
    create: {
      id: COMPANY_CONSULTING_ID,
      name: 'Consultora Horizonte',
      contactName: 'Lucía Fernández',
      contactEmail: 'practicas@horizonte.example',
      phone: '01-555-3000',
      address: 'Calle Los Cedros 432, San Isidro',
    },
  });

  await prisma.vacancy.upsert({
    where: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    update: {
      companyId: COMPANY_TECH_ID,
      careerId: careerA,
      createdById: admin.id,
      title: 'Practicante de Desarrollo Backend',
      description:
        'Apoyo en el desarrollo de APIs con Node.js y PostgreSQL bajo supervisión del equipo de ingeniería.',
      minAverage: 14,
      isOpen: true,
    },
    create: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      companyId: COMPANY_TECH_ID,
      careerId: careerA,
      createdById: admin.id,
      title: 'Practicante de Desarrollo Backend',
      description:
        'Apoyo en el desarrollo de APIs con Node.js y PostgreSQL bajo supervisión del equipo de ingeniería.',
      minAverage: 14,
      isOpen: true,
    },
  });

  await prisma.vacancy.upsert({
    where: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
    update: {
      companyId: COMPANY_BANK_ID,
      careerId: careerB,
      createdById: admin.id,
      title: 'Practicante de Análisis Financiero',
      description:
        'Análisis de indicadores financieros y elaboración de reportes para la gerencia de riesgos.',
      minAverage: null,
      isOpen: true,
    },
    create: {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      companyId: COMPANY_BANK_ID,
      careerId: careerB,
      createdById: admin.id,
      title: 'Practicante de Análisis Financiero',
      description:
        'Análisis de indicadores financieros y elaboración de reportes para la gerencia de riesgos.',
      minAverage: null,
      isOpen: true,
    },
  });

  await prisma.vacancy.upsert({
    where: { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' },
    update: {
      companyId: COMPANY_CONSULTING_ID,
      careerId: careerA,
      createdById: admin.id,
      title: 'Practicante de Datos y Automatización',
      description:
        'Construcción de tableros de control y automatización de procesos internos con Python y SQL.',
      minAverage: 15,
      isOpen: true,
    },
    create: {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      companyId: COMPANY_CONSULTING_ID,
      careerId: careerA,
      createdById: admin.id,
      title: 'Practicante de Datos y Automatización',
      description:
        'Construcción de tableros de control y automatización de procesos internos con Python y SQL.',
      minAverage: 15,
      isOpen: true,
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
