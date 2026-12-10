import { createHash } from 'crypto';

import * as Sentry from '@sentry/node';
import { type Request } from 'express';
import { type ExecutionResult, getOperationAST, Kind, print } from 'graphql';
import { type Plugin } from 'graphql-yoga';

import { classifyAuthPrincipal } from 'src/engine/guards/utils/classify-auth-principal.util';
import { type WorkspaceCacheOrDerivedCacheKeyName } from 'src/engine/workspace-cache/types/workspace-cache-key.type';

export type CachedOperationConfig = {
  rootField: string;
  dependencies: WorkspaceCacheOrDerivedCacheKeyName[];
  scope: 'workspace' | 'userWorkspace';
};

export type CacheMetadataPluginConfig = {
  cacheGetter: (key: string) => Promise<ExecutionResult | undefined>;
  cacheSetter: (key: string, value: ExecutionResult) => Promise<void>;
  operationsToCache: Record<string, CachedOperationConfig>;
  dependencyHashGetter: (
    workspaceId: string,
    cacheKeyNames: WorkspaceCacheOrDerivedCacheKeyName[],
  ) => Promise<string>;
};

export function useCachedMetadata(
  config: CacheMetadataPluginConfig,
): Plugin<{ req: Request }, { req: Request }> {
  return {
    async onExecute({ args, setResultAndStopExecution }) {
      const { req } = args.contextValue;
      const workspaceId = req.workspace?.id;
      const userWorkspaceId = req.userWorkspaceId;
      const operationName = args.operationName;
      const principal = classifyAuthPrincipal(req);

      if (
        !workspaceId ||
        !userWorkspaceId ||
        principal?.kind !== 'userSession' ||
        principal.variant !== 'standard' ||
        !operationName ||
        !Object.hasOwn(config.operationsToCache, operationName)
      ) {
        return;
      }

      const operationConfig = config.operationsToCache[operationName];
      const operation = getOperationAST(args.document, operationName);
      const selections = operation?.selectionSet.selections ?? [];
      const [rootField] = selections;

      // The operation name is client-provided. Only cache the configured
      // metadata resolver, with no other roots or root-level fragments.
      if (
        operation?.operation !== 'query' ||
        selections.length !== 1 ||
        rootField?.kind !== Kind.FIELD ||
        rootField.name.value !== operationConfig.rootField
      ) {
        return;
      }

      let cacheKey: string;
      try {
        const dependencyHash = await config.dependencyHashGetter(
          workspaceId,
          operationConfig.dependencies,
        );
        const queryHash = createHash('sha256')
          .update(print(args.document))
          .update(JSON.stringify(args.variableValues ?? null))
          .digest('hex');
        const userScope =
          operationConfig.scope === 'userWorkspace'
            ? `:${userWorkspaceId}`
            : '';

        cacheKey = `graphql:operations:v2:${operationName}:${workspaceId}:${dependencyHash}${userScope}:${req.locale}:${queryHash}`;
      } catch (error) {
        Sentry.captureException(error);
        return;
      }

      const getCachedResponse = (phase: 'request' | 'response') =>
        Sentry.startSpan(
          {
            name: 'metadata GraphQL cache lookup',
            op: 'cache.get',
            onlyIfParent: true,
            attributes: {
              'cache.phase': phase,
              'graphql.operation.name': operationName,
              'graphql.operation.type': 'query',
            },
          },
          async (span) => {
            const result = await config.cacheGetter(cacheKey);

            span.setAttribute('cache.hit', Boolean(result));

            return result;
          },
        );

      try {
        const cachedResponse = await getCachedResponse('request');

        if (cachedResponse) {
          setResultAndStopExecution(cachedResponse);
          return;
        }
      } catch (error) {
        Sentry.captureException(error);
        return;
      }

      return {
        async onExecuteDone({ result }) {
          if (
            Symbol.asyncIterator in result ||
            !result.data ||
            result.errors?.length
          ) {
            return;
          }

          try {
            if (!(await getCachedResponse('response'))) {
              await config.cacheSetter(cacheKey, result);
            }
          } catch (error) {
            Sentry.captureException(error);
          }
        },
      };
    },
  };
}
