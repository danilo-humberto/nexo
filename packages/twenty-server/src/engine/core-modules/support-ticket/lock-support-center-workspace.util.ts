import { type EntityManager } from 'typeorm';

// Sector changes and ticket writes share a lock so neither can commit against stale membership.
export const lockSupportCenterWorkspace = async (
  manager: EntityManager,
  workspaceId: string,
) => {
  await manager.query(
    "SELECT pg_advisory_xact_lock(hashtextextended('nexo-support-center:' || $1::uuid::text, 0))",
    [workspaceId],
  );
};
