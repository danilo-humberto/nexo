import { styled } from '@linaria/react';
import { themeCssVariables } from 'twenty-ui/theme';
import {
  StyledSupportTicketBar,
  StyledSupportTicketPanel,
} from '@/support-ticket/components/SupportTicketLayout';

export const StyledFormsHeader = styled(StyledSupportTicketBar)`
  padding: 16px 24px;
  border-bottom: 1px solid ${themeCssVariables.border.color.medium};
  justify-content: flex-end;
  > :first-child {
    margin-right: auto;
  }
  button {
    min-height: 36px;
  }
  @container ticket-builder (max-width: 800px) {
    justify-content: flex-start;
    padding: 12px;
    > :first-child {
      width: 100%;
    }
  }
`;

export const StyledEditorLayout = styled.div`
  display: grid;
  flex: 1;
  min-height: 0;
  grid-template-columns: clamp(218px, 21cqw, 330px) minmax(0, 1fr) clamp(
      275px,
      25cqw,
      400px
    );
  gap: 16px;
  padding: 16px;
  > * {
    overflow: auto;
    min-width: 0;
  }
  &[data-preview='true'] {
    grid-template-columns: minmax(0, 1fr);
  }
  @container ticket-builder (max-width: 910px) {
    flex: none;
    grid-template-columns: minmax(0, 1fr) minmax(270px, 38%);
    > :first-child:not(:only-child) {
      grid-column: 1/-1;
      max-height: 225px;
    }
  }
  @container ticket-builder (max-width: 680px) {
    grid-template-columns: minmax(0, 1fr);
    padding: 10px;
    > :last-child:not(:only-child) {
      grid-row: 2;
    }
  }
`;

export const StyledEditorPane = styled(StyledSupportTicketPanel)`
  align-content: start;
  background: ${themeCssVariables.background.secondary};
  border-radius: 12px;
  padding: clamp(12px, 1.3cqw, 22px);
  grid-template-columns: minmax(0, 1fr);
  > :first-child {
    margin-bottom: 8px;
  }
  > button {
    min-height: 38px;
    color: #508aff;
    border-color: #508aff;
  }
  label :is(input:not([type='checkbox']), select) {
    min-height: 38px;
    border-radius: 7px;
  }
`;

export const StyledFieldButton = styled.button`
  background: none;
  color: ${themeCssVariables.font.color.primary};
  font: inherit;
  border: 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 13px 8px;
  overflow-wrap: anywhere;
  flex: 1;
  min-width: 0;
  svg {
    flex-shrink: 0;
    color: ${themeCssVariables.font.color.secondary};
  }
  &[aria-pressed='true'] svg {
    color: #508aff;
  }
  small {
    display: block;
    color: ${themeCssVariables.font.color.secondary};
    font-size: 12px;
    margin-top: 4px;
  }
`;

export const StyledRequiredLabel = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-direction: row-reverse;
  padding: 8px 0 18px;
  border-bottom: 1px solid ${themeCssVariables.border.color.medium};
  input {
    appearance: none;
    background: ${themeCssVariables.font.color.tertiary};
    border-radius: 20px;
    padding: 3px;
    width: 38px;
    margin: 0;
    cursor: pointer;
    &::before {
      content: '';
      display: block;
      background: white;
      height: 16px;
      width: 16px;
      border-radius: 50%;
    }
    &:checked {
      background: #386af2;
    }
    &:checked::before {
      transform: translateX(16px);
    }
  }
`;
