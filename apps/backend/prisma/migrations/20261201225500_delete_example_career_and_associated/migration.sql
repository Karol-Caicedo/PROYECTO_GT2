-- Eliminar definitivamente el registro de ejemplo quemado (CAR-EJEMPLO-A / Carrera de ejemplo A)
-- junto con todas las vacantes, postulaciones, documentos, estudiantes y alcances asociados.
DO $$
DECLARE
  example_career_id UUID;
  student_user_ids UUID[];
BEGIN
  SELECT id INTO example_career_id
  FROM "Career"
  WHERE "code" = 'CAR-EJEMPLO-A' OR "name" = 'Carrera de ejemplo A'
  LIMIT 1;

  IF example_career_id IS NULL THEN
    RETURN;
  END IF;

  -- Recolectar usuarios de estudiantes que pertenezcan a la carrera de ejemplo
  SELECT COALESCE(array_agg("userId"), ARRAY[]::UUID[]) INTO student_user_ids
  FROM "Student"
  WHERE "careerId" = example_career_id;

  -- 1. Eliminar eventos y documentos de postulaciones asociadas a vacantes o estudiantes de esta carrera
  DELETE FROM "ApplicationEvent"
  WHERE "applicationId" IN (
    SELECT a.id
    FROM "Application" a
    LEFT JOIN "Vacancy" v ON v.id = a."vacancyId"
    LEFT JOIN "Student" s ON s.id = a."studentId"
    WHERE v."careerId" = example_career_id OR s."careerId" = example_career_id
  );

  DELETE FROM "Document"
  WHERE "applicationId" IN (
    SELECT a.id
    FROM "Application" a
    LEFT JOIN "Vacancy" v ON v.id = a."vacancyId"
    LEFT JOIN "Student" s ON s.id = a."studentId"
    WHERE v."careerId" = example_career_id OR s."careerId" = example_career_id
  )
  OR "studentId" IN (
    SELECT id FROM "Student" WHERE "careerId" = example_career_id
  );

  -- 2. Eliminar postulaciones asociadas a vacantes o estudiantes de esta carrera
  DELETE FROM "Application"
  WHERE "vacancyId" IN (SELECT id FROM "Vacancy" WHERE "careerId" = example_career_id)
     OR "studentId" IN (SELECT id FROM "Student" WHERE "careerId" = example_career_id);

  -- 3. Eliminar vacantes, alcances de admin y estudiantes de esta carrera
  DELETE FROM "Vacancy" WHERE "careerId" = example_career_id;
  DELETE FROM "AdminCareerScope" WHERE "careerId" = example_career_id;
  DELETE FROM "Student" WHERE "careerId" = example_career_id;

  -- 4. Limpiar usuarios huérfanos de estudiantes pertenecientes únicamente a esa carrera de ejemplo
  IF array_length(student_user_ids, 1) IS NOT NULL THEN
    DELETE FROM "PasswordResetToken" WHERE "userId" = ANY(student_user_ids);
    DELETE FROM "RefreshToken" WHERE "userId" = ANY(student_user_ids);
    DELETE FROM "SmtpConnection" WHERE "userId" = ANY(student_user_ids);
    DELETE FROM "OutgoingEmailAttachment"
    WHERE "outgoingEmailId" IN (
      SELECT id FROM "OutgoingEmail" WHERE "senderUserId" = ANY(student_user_ids)
    );
    DELETE FROM "OutgoingEmail" WHERE "senderUserId" = ANY(student_user_ids);
    DELETE FROM "ApplicationEvent" WHERE "actorId" = ANY(student_user_ids);
    DELETE FROM "AuditLog"
    WHERE "actorId" = ANY(student_user_ids) OR "targetId" = ANY(student_user_ids);
    DELETE FROM "Notification" WHERE "recipientUserId" = ANY(student_user_ids);
    UPDATE "User" SET "disabledById" = NULL WHERE "disabledById" = ANY(student_user_ids);
    UPDATE "Vacancy" SET "createdById" = NULL WHERE "createdById" = ANY(student_user_ids);
    UPDATE "Application" SET "criteriaReviewedById" = NULL WHERE "criteriaReviewedById" = ANY(student_user_ids);
    UPDATE "Application" SET "statusUpdatedById" = NULL WHERE "statusUpdatedById" = ANY(student_user_ids);
    DELETE FROM "AdminCareerScope"
    WHERE "userId" = ANY(student_user_ids) OR "createdBy" = ANY(student_user_ids);
    DELETE FROM "User" WHERE id = ANY(student_user_ids);
  END IF;

  -- 5. Limpiar referencias opcionales por careerId y eliminar la carrera de ejemplo
  UPDATE "AuditLog" SET "careerId" = NULL WHERE "careerId" = example_career_id;
  UPDATE "ApplicationEvent" SET "careerId" = NULL WHERE "careerId" = example_career_id;
  DELETE FROM "Notification" WHERE "careerId" = example_career_id;
  DELETE FROM "Career" WHERE id = example_career_id;
END $$;
