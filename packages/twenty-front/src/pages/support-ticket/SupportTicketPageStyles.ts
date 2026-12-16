import { styled } from '@linaria/react';
import { MOBILE_VIEWPORT, themeCssVariables } from 'twenty-ui/theme';

import {
  StyledSupportTicketBar,
  StyledSupportTicketPage,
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
  background: ${themeCssVariables.background.primary};
  color: ${themeCssVariables.font.color.primary};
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
  padding: 13px 20px;
  > a {
    padding: 6px 14px;
    min-height: 34px;
    border-radius: 8px;
  }
  h1 {
    display: flex;
    gap: 16px;
    align-items: center;
    font-size: 21px;
    a {
      color: inherit;
      display: flex;
    }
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
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  select {
    width: min(100%, 190px);
  }
`;

export const StyledFormsPage = styled(StyledSupportTicketPage)`
  padding: 0;
`;

export const StyledFormsContent = styled.div`
  container: ticket-builder / inline-size;
  display: flex;
  flex-direction: column;
  height: 100%;
  > p {
    padding: 12px 24px;
    margin: 0;
  }
`;

export const StyledCreateTicketPage = styled(StyledSupportTicketPage)`
  background: ${themeCssVariables.background.primary};
  padding: clamp(12px, 3vw, 32px);
`;

export const StyledCreateTicketCard = styled.div`
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.background.transparent.strong};
  border-radius: ${themeCssVariables.border.radius.lg};
  box-shadow: ${themeCssVariables.boxShadow.strong};
  display: grid;
  gap: ${themeCssVariables.spacing[5]};
  grid-template-columns: minmax(0, 1fr);
  margin-inline: auto;
  max-width: 800px;
  overflow-wrap: anywhere;
  padding: clamp(16px, 2vw, 24px);

  form {
    grid-template-columns: minmax(0, 1fr);
  }

  form input:not([type='checkbox'], [type='file']),
  form select,
  form textarea {
    border-color: ${themeCssVariables.border.color.strong};
    border-radius: ${themeCssVariables.border.radius.md};
    font-weight: ${themeCssVariables.font.weight.regular};
    line-height: 1.5;
    min-height: 40px;
    padding-inline: ${themeCssVariables.spacing[3]};
  }

  form :is(input, textarea)::placeholder,
  select:required:invalid {
    color: ${themeCssVariables.font.color.secondary};
    opacity: 1;
  }

  form svg + select {
    padding-inline-start: ${themeCssVariables.spacing[10]};
  }

  form :is(input:not([type='file']), select, textarea):focus-visible {
    outline: 2px solid ${themeCssVariables.accent.accent10};
    outline-offset: 1px;
  }

  form > div > button {
    min-height: 40px;
    padding-inline: ${themeCssVariables.spacing[4]};
  }

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    form > div > button {
      flex: 1 1 auto;
      padding-inline: ${themeCssVariables.spacing[2]};
    }
  }

  form > div > button[data-variant='outline'] {
    border-color: ${themeCssVariables.border.color.strong};
  }

  form fieldset fieldset {
    border: 1px solid ${themeCssVariables.border.color.strong};
    border-radius: ${themeCssVariables.border.radius.md};
    margin: 0;
    min-width: 0;
    padding: ${themeCssVariables.spacing[3]};
  }

  form fieldset fieldset label {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
  }

  form fieldset button {
    background: transparent;
    border: 0;
    color: ${themeCssVariables.accent.accent11};
    cursor: pointer;
    font: inherit;
    text-decoration: underline;
  }
`;

export const StyledCreateTicketHeader = styled.header`
  align-items: center;
  border-bottom: 1px solid ${themeCssVariables.background.transparent.strong};
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: space-between;
  padding-bottom: ${themeCssVariables.spacing[4]};

  h1 {
    align-items: center;
    color: ${themeCssVariables.font.color.primary};
    display: flex;
    font-size: ${themeCssVariables.font.size.xxl};
    gap: ${themeCssVariables.spacing[3]};
    letter-spacing: -0.025em;
    margin: 0;
    outline: none;
  }

  svg {
    background: ${themeCssVariables.accent.accent3};
    border-radius: ${themeCssVariables.border.radius.lgRound};
    box-sizing: content-box;
    color: ${themeCssVariables.accent.accent10};
    flex-shrink: 0;
    height: 24px;
    padding: ${themeCssVariables.spacing[3]};
    width: 24px;
  }
`;

export const StyledQueueLayout = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
  min-width: 0;
  container: queue-layout / inline-size;
`;
export const StyledQueueList = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  min-width: 0;
  container: ticket-list / inline-size;
  > :first-child {
    overflow-x: auto;
    flex-shrink: 0;
  }
  @container queue-layout (max-width: 850px) {
    &:has(+ aside) {
      display: none;
    }
  }
`;
export const StyledQueuePanel = styled.aside`
  width: clamp(400px, 30%, 490px);
  border-left: 1px solid ${themeCssVariables.border.color.medium};
  container: support-ticket-detail / inline-size;
  overflow: auto;
  @container queue-layout (max-width:850px) {
    width: 100%;
  }
  > header {
    display: flex;
    align-items: center;
    gap: 10px;
    position: sticky;
    top: 0;
    z-index: 4;
    background: ${themeCssVariables.background.primary};
    padding: 0 14px;
    height: 39px;
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    color: ${themeCssVariables.font.color.secondary};
  }
  > header a,
  > header button {
    background: transparent;
    border: 0;
    cursor: pointer;
    color: inherit;
    padding: 4px;
    display: flex;
  }
  > header a:hover,
  > header button:hover {
    background: ${themeCssVariables.background.secondary};
  }
  > header span {
    flex: 1;
  }
  > p {
    padding-inline: 16px;
  }
`;
