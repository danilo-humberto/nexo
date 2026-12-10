import * as Sentry from '@sentry/node';
import { type Request } from 'express';
import { type ExecutionResult, parse } from 'graphql';

import { useCachedMetadata } from 'src/engine/api/graphql/graphql-config/hooks/use-cached-metadata';
import { JwtTokenTypeEnum } from 'src/engine/core-modules/auth/types/jwt-token-type.enum';

jest.mock('@sentry/node', () => ({
  captureException: jest.fn(),
  startSpan: jest.fn(),
}));

describe('useCachedMetadata', () => {
  const mockSpan = { setAttribute: jest.fn() };

  const createRequest = (overrides: Partial<Request> = {}) =>
    ({
      locale: 'en',
      tokenType: JwtTokenTypeEnum.ACCESS,
      user: { id: 'user-id' },
      userWorkspaceId: 'user-workspace-id',
      workspace: { id: 'workspace-id' },
      ...overrides,
    }) as Request;

  const createHarness = (
    scope: 'workspace' | 'userWorkspace' = 'userWorkspace',
  ) => {
    const cacheGetter = jest.fn().mockResolvedValue(undefined);
    const cacheSetter = jest.fn().mockResolvedValue(undefined);
    const dependencyHashGetter = jest.fn().mockResolvedValue('dependency-hash');
    const plugin = useCachedMetadata({
      cacheGetter,
      cacheSetter,
      operationsToCache: {
        FindAllViews: {
          rootField: 'getViews',
          scope,
          dependencies: ['flatViewMaps'],
        },
      },
      dependencyHashGetter,
    });

    const execute = async ({
      query = 'query FindAllViews { getViews { id } }',
      operationName = 'FindAllViews',
      req = createRequest(),
      variables,
      result = { data: { getViews: [] } },
    }: {
      query?: string;
      operationName?: string;
      req?: Request;
      variables?: Record<string, unknown>;
      result?: ExecutionResult;
    } = {}) => {
      const args = {
        document: parse(query),
        operationName,
        contextValue: { req },
        variableValues: variables,
      };
      const setResultAndStopExecution = jest.fn();
      const hooks = await plugin.onExecute?.({
        args,
        setResultAndStopExecution,
      } as never);

      await hooks?.onExecuteDone?.({ result } as never);

      return setResultAndStopExecution;
    };

    return { cacheGetter, cacheSetter, dependencyHashGetter, execute };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .mocked(Sentry.startSpan)
      .mockImplementation((_options, callback) => callback(mockSpan as never));
  });

  it('returns a cached metadata result without executing the resolver again', async () => {
    const { cacheGetter, cacheSetter, execute } = createHarness();
    const result = { data: { getViews: [{ id: 'view-id' }] } };
    cacheGetter.mockResolvedValue(result);

    const stopExecution = await execute();

    expect(stopExecution).toHaveBeenCalledWith(result);
    expect(cacheGetter).toHaveBeenCalledTimes(1);
    expect(cacheSetter).not.toHaveBeenCalled();
    expect(mockSpan.setAttribute).toHaveBeenCalledWith('cache.hit', true);
  });

  it('preserves a value populated after the initial cache miss', async () => {
    const { cacheGetter, cacheSetter, execute } = createHarness();
    cacheGetter
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ data: { getViews: [{ id: 'view-id' }] } });

    const stopExecution = await execute();

    expect(stopExecution).not.toHaveBeenCalled();
    expect(cacheGetter).toHaveBeenCalledTimes(2);
    expect(cacheSetter).not.toHaveBeenCalled();
  });

  it('stores valid metadata in the new namespace scoped to the workspace member', async () => {
    const { cacheGetter, cacheSetter, dependencyHashGetter, execute } =
      createHarness();
    const result = { data: { getViews: [] } };

    await execute({ result });

    expect(dependencyHashGetter).toHaveBeenCalledTimes(1);
    expect(dependencyHashGetter).toHaveBeenCalledWith('workspace-id', [
      'flatViewMaps',
    ]);
    const cacheKey = cacheGetter.mock.calls[0][0];
    expect(cacheKey).toMatch(/^graphql:operations:v2:FindAllViews:/);
    expect(cacheKey).toContain(':user-workspace-id:en:');
    expect(cacheSetter).toHaveBeenCalledWith(cacheKey, result);
  });

  it('separates different variables while sharing workspace-scoped metadata', async () => {
    const { cacheGetter, execute } = createHarness('workspace');

    const query =
      'query FindAllViews($types: [ViewType!]) { getViews(viewTypes: $types) { id } }';
    await execute({ query, variables: { types: ['TABLE'] } });
    await execute({
      query,
      variables: { types: ['TABLE'] },
      req: createRequest({ userWorkspaceId: 'another-member' }),
    });
    await execute({ query, variables: { types: ['KANBAN'] } });

    const [first, same, different] = cacheGetter.mock.calls.filter(
      (_, index) => index % 2 === 0,
    );
    expect(first[0]).toBe(same[0]);
    expect(first[0]).not.toBe(different[0]);
  });

  it.each([
    ['query Other { getViews { id } }', 'Other'],
    ['query constructor { getViews { id } }', 'constructor'],
    ['query FindAllViews { object { id } }', 'FindAllViews'],
    ['query FindAllViews { getViews { id } object { id } }', 'FindAllViews'],
    ['query FindAllViews { ... on Query { getViews { id } } }', 'FindAllViews'],
    ['mutation FindAllViews { updateView { id } }', 'FindAllViews'],
  ])('leaves %s outside the response cache', async (query, operationName) => {
    const { cacheGetter, cacheSetter, dependencyHashGetter, execute } =
      createHarness();

    const stopExecution = await execute({ query, operationName });

    expect(stopExecution).not.toHaveBeenCalled();
    expect(dependencyHashGetter).not.toHaveBeenCalled();
    expect(cacheGetter).not.toHaveBeenCalled();
    expect(cacheSetter).not.toHaveBeenCalled();
  });

  it('does not cache metadata without an authenticated workspace member', async () => {
    const { cacheGetter, cacheSetter, execute } = createHarness();

    await execute({ req: createRequest({ userWorkspaceId: undefined }) });

    expect(cacheGetter).not.toHaveBeenCalled();
    expect(cacheSetter).not.toHaveBeenCalled();
  });

  it('serves the request uncached if dependency hashes cannot be resolved', async () => {
    const { cacheGetter, cacheSetter, dependencyHashGetter, execute } =
      createHarness();
    dependencyHashGetter.mockRejectedValue(
      new Error('cache storage unavailable'),
    );

    await execute();

    expect(cacheGetter).not.toHaveBeenCalled();
    expect(cacheSetter).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });
});
