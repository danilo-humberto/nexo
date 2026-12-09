export const SUPPORT_SECTOR_CRM_TOOLS = [
  'workflow',
  'dashboard',
  'agent',
] as const;

export type SupportSectorCrmTool = (typeof SUPPORT_SECTOR_CRM_TOOLS)[number];
