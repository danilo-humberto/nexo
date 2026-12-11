import { styled } from '@linaria/react';
import { MOBILE_VIEWPORT, themeCssVariables } from 'twenty-ui/theme';

import {
  StyledSupportTicketBar,
  StyledSupportTicketContent,
  StyledSupportTicketField,
} from '@/support-ticket/components/SupportTicketLayout';
import { PageContainer } from '@/ui/layout/page/components/PageContainer';

export const StyledMyTicketPage = styled(PageContainer)`
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    padding-bottom: ${themeCssVariables.spacing[20]};
  }
`;

export const StyledMyTicketContent = styled.div`
  container: support-ticket-detail / inline-size;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    flex: 1 0 auto;
  }

  > p {
    margin: ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[6]};
  }
`;

export const StyledMyTicketHeader = styled(StyledSupportTicketBar)`
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[6]};

  h1 {
    font-size: ${themeCssVariables.font.size.lg};
    margin: 0;
  }
`;

export const StyledListPage = styled(PageContainer)`
  flex: 1;
  min-height: 0;
  min-width: 0;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    padding-bottom: ${themeCssVariables.spacing[20]};
  }
`;

export const StyledListTitle = styled.h1`
  font: inherit;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const StyledListMessage = styled.div`
  color: ${themeCssVariables.font.color.secondary};
  padding: ${themeCssVariables.spacing[3]};
`;

export const StyledPagination = styled.div`
  align-items: center;
  border-top: 1px solid ${themeCssVariables.border.color.light};
  display: flex;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: flex-end;
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[3]};
`;

export const StyledFormSectorField = styled(StyledSupportTicketField)`
  inline-size: min(100%, 24rem);
`;

export const StyledCreateTicketContent = styled(StyledSupportTicketContent)`
  container: support-ticket-create / inline-size;
`;

export const StyledCreateTicketLayout = styled.div`
  align-items: start;
  display: grid;
  gap: ${themeCssVariables.spacing[8]};
  grid-template-columns: minmax(0, 1fr);

  @container support-ticket-create (min-width: 660px) {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
`;

export const StyledCreateTicketGuide = styled.header`
  display: grid;
  gap: ${themeCssVariables.spacing[3]};

  h1 {
    font-size: ${themeCssVariables.font.size.xxl};
    margin: 0;
  }

  p {
    color: ${themeCssVariables.font.color.secondary};
    line-height: 1.5;
    margin: 0;
  }
`;

export const StyledCreateTicketTip = styled.div`
  border-inline-start: 2px solid ${themeCssVariables.border.color.strong};
  display: grid;
  gap: ${themeCssVariables.spacing[1]};
  margin-block-start: ${themeCssVariables.spacing[4]};
  padding-inline-start: ${themeCssVariables.spacing[3]};

  h2 {
    font-size: ${themeCssVariables.font.size.md};
    margin: 0;
  }
`;

export const StyledCreateTicketFormColumn = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  min-width: 0;

  @container support-ticket-create (min-width: 660px) {
    border-inline-start: 1px solid ${themeCssVariables.border.color.strong};
    padding-inline-start: ${themeCssVariables.spacing[8]};
  }

  form > label > :is(input, select, textarea) {
    border-color: ${themeCssVariables.border.color.strong};
    min-height: 40px;
  }

  form > label > :is(input, textarea)::placeholder {
    color: ${themeCssVariables.font.color.secondary};
    opacity: 1;
  }
`;
