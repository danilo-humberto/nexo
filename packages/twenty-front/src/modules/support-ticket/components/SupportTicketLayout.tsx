import { styled } from '@linaria/react';
import { themeCssVariables } from 'twenty-ui/theme';

export const StyledSupportTicketPage = styled.div`
  box-sizing: border-box;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;
  padding: clamp(16px, 4vw, 40px);
`;

export const StyledSupportTicketContent = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[6]};
  margin-inline: auto;
  max-width: 980px;
`;

export const StyledSupportTicketBar = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: space-between;
`;

export const StyledSupportTicketStack = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
`;

export const StyledSupportTicketForm = styled.form`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
`;

export const StyledTicketRequiredMark = styled.span`
  color: ${themeCssVariables.font.color.danger};
  font-weight: ${themeCssVariables.font.weight.semiBold};
`;

export const StyledSupportTicketField = styled.label`
  color: ${themeCssVariables.font.color.primary};
  display: grid;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[2]};
  min-width: 0;

  input:not([type='checkbox']),
  select,
  textarea {
    background: ${themeCssVariables.background.primary};
    border: 1px solid ${themeCssVariables.border.color.medium};
    border-radius: ${themeCssVariables.border.radius.sm};
    box-sizing: border-box;
    color: inherit;
    font: inherit;
    min-height: 34px;
    min-width: 0;
    padding: ${themeCssVariables.spacing[2]};
    width: 100%;
  }

  textarea {
    resize: vertical;
  }
`;

export const StyledSupportTicketPanel = styled.section`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
  min-width: 0;
  padding: ${themeCssVariables.spacing[4]};
`;

export const StyledSupportTicketText = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`;

export const StyledSupportTicketError = styled.p`
  color: ${themeCssVariables.color.red};
  margin: 0;
`;

export const StyledTicketSplitLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;

  @container support-ticket-detail (min-width: 720px) {
    flex: 1;
    grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
    grid-template-rows: minmax(0, 1fr);
  }
`;

export const StyledTicketDetails = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[6]};
  padding: ${themeCssVariables.spacing[6]};

  @container support-ticket-detail (min-width: 720px) {
    overflow: auto;
  }
`;

export const StyledTicketSubject = styled.h2`
  font-size: ${themeCssVariables.font.size.xxl};
  margin: 0;
  overflow-wrap: anywhere;
`;

export const StyledTicketSectionTitle = styled.h3`
  font-size: ${themeCssVariables.font.size.lg};
  margin: 0;
`;

export const StyledTicketFields = styled.dl`
  margin: 0;
`;

export const StyledTicketFieldRow = styled.div`
  align-items: baseline;
  border-top: 1px solid ${themeCssVariables.border.color.light};
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  padding-block: ${themeCssVariables.spacing[3]};

  dt {
    color: ${themeCssVariables.font.color.secondary};
    overflow-wrap: anywhere;
  }

  dd {
    display: grid;
    gap: ${themeCssVariables.spacing[2]};
    justify-items: start;
    margin: 0;
    overflow-wrap: anywhere;
  }

  dd button {
    height: auto;
    max-width: 100%;
    text-align: start;
    white-space: normal;
  }
`;

export const StyledTicketDisclosure = styled.details`
  border-block-start: 1px solid ${themeCssVariables.border.color.light};

  > summary {
    cursor: pointer;
    font-weight: ${themeCssVariables.font.weight.semiBold};
    padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[1]};
  }

  > :not(summary) {
    margin-block-start: ${themeCssVariables.spacing[2]};
  }
`;

export const StyledTicketChat = styled.section`
  background: ${themeCssVariables.background.secondary};
  border-block-start: 1px solid ${themeCssVariables.border.color.light};
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-block-size: 24rem;

  @container support-ticket-detail (min-width: 720px) {
    border-block-start: 0;
    border-inline-start: 1px solid ${themeCssVariables.border.color.light};
    min-block-size: 0;
  }
`;

export const StyledTicketChatHeader = styled(StyledTicketSectionTitle)`
  border-block-end: 1px solid ${themeCssVariables.border.color.light};
  padding: ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[6]};
`;

export const StyledTicketChatMessages = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[4]};
  overflow: auto;
  padding: ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[6]};

  @container support-ticket-detail (max-width: 719px) {
    max-block-size: 24rem;
  }
`;

export const StyledTicketChatMessage = styled.div`
  align-items: start;
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
  grid-template-columns: auto minmax(0, 1fr);

  time {
    color: ${themeCssVariables.font.color.secondary};
    font-size: ${themeCssVariables.font.size.sm};
  }
`;

export const StyledTicketChatAuthor = styled.div`
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
  margin-block-end: ${themeCssVariables.spacing[1]};
`;

export const StyledTicketChatFooter = styled.div`
  border-block-start: 1px solid ${themeCssVariables.border.color.light};
  padding: ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[6]};

  form {
    align-items: stretch;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  label {
    flex: 1 1 12rem;
  }

  form > div {
    display: flex;
  }

  textarea,
  button {
    min-block-size: ${themeCssVariables.spacing[12]};
  }

  textarea {
    border-radius: ${themeCssVariables.border.radius.lg};
    max-block-size: 8rem;
  }

  button {
    block-size: auto;
  }
`;
