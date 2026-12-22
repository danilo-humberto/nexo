import { type EntityManager } from 'typeorm';

import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';

export const memberDisplayName = `COALESCE(
  NULLIF(trim(concat_ws(' ', wm."nameFirstName", wm."nameLastName")), ''),
  NULLIF(trim(concat_ws(' ', u."firstName", u."lastName")), '')
)`;

export const memberProfileJoin = (workspaceId: string) => `
  LEFT JOIN "${getWorkspaceSchemaName(workspaceId)}"."workspaceMember" wm
    ON wm."userId" = u.id AND wm."deletedAt" IS NULL
`;

export const loadTicketActorNames = async (
  manager: EntityManager,
  workspaceId: string,
  events: { actorUserWorkspaceId: string | null }[],
) => {
  const ids = new Set<string>();
  for (const { actorUserWorkspaceId } of events) {
    if (actorUserWorkspaceId) ids.add(actorUserWorkspaceId);
  }
  const names = new Map<string, string>();
  if (!ids.size) return names;

  const rows = await manager.query<{ id: string; name: string | null }[]>(
    `SELECT m.id, ${memberDisplayName} AS name
     FROM core."userWorkspace" m
     JOIN core."user" u ON u.id = m."userId"
     ${memberProfileJoin(workspaceId)}
     WHERE m."workspaceId" = $1 AND m.id = ANY($2::uuid[])
       AND m."deletedAt" IS NULL`,
    [workspaceId, [...ids]],
  );
  for (const { id, name } of rows) {
    if (name) names.set(id, name);
  }
  return names;
};
