-- ════════════════════════════════════════════════════════════════════════════════
-- 0135 · Área de la tarea (filtro por disciplina)
--
-- Las tareas del Operations Hub no tenían forma de agruparse: marketing, ventas,
-- producto y operación caían en la misma lista. Con `category` se filtran por
-- área y se asignan al colaborador correcto sin duplicar tareas.
--
-- Aditivo: el default 'GENERAL' deja intactas las tareas existentes.
-- ════════════════════════════════════════════════════════════════════════════════

ALTER TABLE nexus_tasks ADD COLUMN IF NOT EXISTS category varchar(32) NOT NULL DEFAULT 'GENERAL';

CREATE INDEX IF NOT EXISTS idx_nexus_tasks_org_category
  ON nexus_tasks (canonical_org_id, category, status);
