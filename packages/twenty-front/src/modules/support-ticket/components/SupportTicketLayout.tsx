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
