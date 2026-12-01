-- 1. Eliminar tabla de asignaturas del catálogo académico
DROP TABLE IF EXISTS "Subject";

-- 2. Limpiar el registro de ejemplo quemado (CAR-EJEMPLO-A / Carrera de ejemplo A) si no tiene estudiantes ni vacantes asociados
DO $$
DECLARE
  example_career_id UUID;
BEGIN
  SELECT id INTO example_career_id
  FROM "Career"
  WHERE "code" = 'CAR-EJEMPLO-A' OR "name" = 'Carrera de ejemplo A'
  LIMIT 1;

  IF example_career_id IS NOT NULL THEN
    DELETE FROM "AdminCareerScope" WHERE "careerId" = example_career_id;

    IF NOT EXISTS (SELECT 1 FROM "Student" WHERE "careerId" = example_career_id)
       AND NOT EXISTS (SELECT 1 FROM "Vacancy" WHERE "careerId" = example_career_id) THEN
      DELETE FROM "Career" WHERE id = example_career_id;
    END IF;
  END IF;
END $$;
