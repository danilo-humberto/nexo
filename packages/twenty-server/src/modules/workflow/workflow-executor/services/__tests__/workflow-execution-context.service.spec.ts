import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { WorkflowExecutionContextService } from 'src/modules/workflow/workflow-executor/services/workflow-execution-context.service';

describe('WorkflowExecutionContextService form record reads', () => {
  const workspaceId = 'workspace';
  const applicationId = 'workspace-custom-application';
  const submitterAuthContext = {
    type: 'user',
    workspace: { id: workspaceId },
    userWorkspaceId: 'form-submitter',
  } as WorkspaceAuthContext;

  const workflowRun = {
    coreWorkflowId: 'workflow',
    createdBy: { workspaceMemberId: 'run-initiator' },
  };

  it.each([
    { sectorObjects: new Set<string>(), checksSubmitter: true },
    { sectorObjects: new Set(['company']), checksSubmitter: true },
    { sectorObjects: undefined, checksSubmitter: false },
  ])(
    'uses the submitter for restricted record reads: $checksSubmitter',
    async ({ sectorObjects, checksSubmitter }) => {
      const resolvePermissionsPrincipalsOrThrow = jest.fn().mockResolvedValue({
        supportSectorCrmObjectIds: sectorObjects,
      });
      const service = new WorkflowExecutionContextService(
        {} as never,
        {} as never,
        {
          getOrRecompute: jest.fn().mockResolvedValue({
            flatWorkflowMaps: {
              universalIdentifierById: { workflow: 'universal-workflow' },
              byUniversalIdentifier: {
                'universal-workflow': { applicationId },
              },
            },
          }),
        } as never,
        {
          get: jest.fn().mockResolvedValue({
            id: workspaceId,
            workspaceCustomApplicationId: applicationId,
          }),
        } as never,
        {} as never,
        { resolvePermissionsPrincipalsOrThrow } as never,
      );

      await expect(
        service.getFormRecordReadContext({
          workflowRun: workflowRun as never,
          workspaceId,
          submitterAuthContext,
        }),
      ).resolves.toEqual(
        checksSubmitter ? { authContext: submitterAuthContext } : null,
      );
      expect(resolvePermissionsPrincipalsOrThrow).toHaveBeenCalledWith({
        authContext: submitterAuthContext,
      });
    },
  );
});
