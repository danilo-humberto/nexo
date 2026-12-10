import { gql, type TypedDocumentNode } from '@apollo/client';

type SupportSectorsPageQuery = {
  supportSectorsPage: {
    items: {
      id: string;
      name: string;
      isActive: boolean;
      acceptsExternalRequests: boolean;
    }[];
    totalCount: number;
  } | null;
};

type SupportSectorsPageVariables = {
  page: number;
  pageSize: 20 | 40;
  search?: string;
  isActive?: boolean;
  acceptsExternalRequests?: boolean;
};

export const SUPPORT_SECTORS_FIRST_PAGE = {
  page: 0,
  pageSize: 20,
} as const;

export const GET_SUPPORT_SECTORS_PAGE: TypedDocumentNode<
  SupportSectorsPageQuery,
  SupportSectorsPageVariables
> = gql`
  query GetSupportSectorsPage(
    $page: Int!
    $pageSize: Int!
    $search: String
    $isActive: Boolean
    $acceptsExternalRequests: Boolean
  ) {
    supportSectorsPage(
      page: $page
      pageSize: $pageSize
      search: $search
      isActive: $isActive
      acceptsExternalRequests: $acceptsExternalRequests
    ) {
      items {
        id
        name
        isActive
        acceptsExternalRequests
      }
      totalCount
    }
  }
`;
