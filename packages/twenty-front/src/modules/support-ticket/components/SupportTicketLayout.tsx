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

export const StyledTicketWorkspace = styled.div`
  &[data-compact='true'] {
    padding: 0;
    gap: 0;
    font-size: 13px;
    section {
      border: 0;
      border-bottom: 1px solid ${themeCssVariables.border.color.light};
      border-radius: 0;
      background: transparent;
      padding: 16px 20px;
    }
    h2 {
      font-size: 17px;
    }
    > details > summary {
      padding: 12px 20px;
      background: ${themeCssVariables.background.secondary};
      font-weight: 500;
    }
  }
  --pad: clamp(14px, 2cqw, 28px);
  --gap: clamp(12px, 1.4cqw, 20px);
  --block-pad: 18px;
  --title-gap: 16px;
  --row-pad: 7px;
  @media (max-height: 960px) {
    --gap: 14px;
    --block-pad: 12px;
    --title-gap: 10px;
    --row-pad: 5px;
  }
  background: ${themeCssVariables.background.primary};
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: var(--gap);
  padding: 6px var(--gap) var(--gap);
  font-size: 14px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  html.dark & {
    color-scheme: dark;
  }
  @container support-ticket-detail (min-width: 780px) {
    &[data-split='true'] {
      flex: 1;
      min-height: 480px;
    }
  }
  svg {
    flex-shrink: 0;
    stroke-width: 1.7;
  }
  button,
  select,
  summary {
    cursor: pointer;
  }
  button {
    background: transparent;
    color: inherit;
    border: 0;
    font: inherit;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 7px;
  }
  button:enabled:hover,
  summary:hover {
    background: ${themeCssVariables.background.transparent.light};
  }
  button.primary {
    background: ${themeCssVariables.color.blue};
    color: ${themeCssVariables.font.color.onAccent};
    font-weight: 600;
    padding: 10px 16px;
  }
  button.primary:enabled:hover {
    background: ${themeCssVariables.color.blue10};
  }
  button.primary:enabled:active {
    background: ${themeCssVariables.color.blue12};
  }
  button:disabled,
  select:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  :focus-visible {
    outline: 2px solid ${themeCssVariables.color.blue};
    outline-offset: 2px;
  }
`;

export const StyledTicketCard = styled.section`
  padding: var(--block-pad) var(--pad);
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: 14px;
  min-width: 0;
  > button {
    width: 100%;
    border: 1px solid ${themeCssVariables.border.color.medium};
    padding: 10px 12px;
    text-align: left;
    justify-content: flex-start;
    margin-top: 6px;
    overflow-wrap: anywhere;
  }
  small {
    margin-left: auto;
    color: ${themeCssVariables.font.color.secondary};
  }
`;

export const StyledTicketHeading = styled(StyledTicketCard)`
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  > svg {
    box-sizing: content-box;
    padding: 12px;
    border-radius: 12px;
    background: ${themeCssVariables.background.transparent.light};
  }
  > div:first-of-type {
    flex: 1 1 380px;
    min-width: 0;
  }
  > div:first-of-type > div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin-top: 8px;
    font-size: 13px;
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  > div:first-of-type span + span {
    border-left: 1px solid ${themeCssVariables.border.color.medium};
    padding-left: 16px;
  }
  [data-overdue] {
    color: ${themeCssVariables.color.red11};
    flex-wrap: wrap;
    strong {
      background: ${themeCssVariables.color.red3};
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 12px;
      white-space: nowrap;
    }
  }
  > button.primary {
    width: auto;
    margin: 0;
    border: 0;
    padding: 12px 18px;
  }
  @container support-ticket-detail (max-width: 680px) {
    > svg {
      display: none;
    }
    > div:first-of-type > div {
      flex-direction: column;
    }
    > div:first-of-type span + span {
      padding: 0;
      border: 0;
    }
  }
`;

export const StyledTicketSubject = styled.h2`
  font-size: clamp(19px, 1.85cqw, 26px);
  line-height: 1.25;
  margin: 0;
  letter-spacing: -0.4px;
`;

export const StyledTicketSectionTitle = styled.h3`
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 18px;
  margin: 0 0 var(--title-gap);
`;

export const StyledTicketToolbar = styled(StyledTicketCard)`
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 14px 22px;
  padding-block: 14px;
  h3 {
    align-self: center;
    margin: 0;
    padding-right: 20px;
    border-right: 1px solid ${themeCssVariables.border.color.medium};
  }
  > :not(h3) {
    flex: 1 1 155px;
    min-width: 0;
    display: grid;
    gap: 7px;
  }
  label,
  > div {
    color: inherit;
    font-size: 13px;
    font-weight: 500;
    gap: 7px;
  }
  span,
  summary,
  fieldset label {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  details {
    position: relative;
    min-width: 0;
  }
  summary,
  label select,
  label input[type='date'] {
    background: ${themeCssVariables.background.primary};
    border: 1px solid ${themeCssVariables.border.color.strong};
    border-radius: 7px;
    min-height: 36px;
    padding: 6px 11px;
    color: inherit;
    font: inherit;
    font-weight: 400;
    box-sizing: border-box;
  }
  summary {
    list-style: none;
    justify-content: space-between;
  }
  summary span {
    display: block;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  fieldset {
    position: absolute;
    top: 100%;
    left: 0;
    z-index: 5;
    margin: 4px 0;
    padding: 10px;
    box-sizing: border-box;
    background: ${themeCssVariables.background.secondary};
    border-radius: 10px;
    border: 1px solid ${themeCssVariables.border.color.medium};
    min-width: 100%;
    width: min(270px, 75cqw);
    max-height: 220px;
    overflow: auto;
    box-shadow: ${themeCssVariables.boxShadow.strong};
  }
  legend {
    position: absolute;
    clip-path: inset(50%);
  }
  input[type='checkbox'] {
    accent-color: ${themeCssVariables.color.blue};
  }
  fieldset label {
    border-radius: ${themeCssVariables.border.radius.sm};
    cursor: pointer;
    padding: 6px;
  }
  fieldset label:hover,
  fieldset label:focus-within {
    background: ${themeCssVariables.background.transparent.light};
  }
  fieldset input[type='checkbox'] {
    cursor: inherit;
  }
  form button {
    border: 1px solid ${themeCssVariables.border.color.medium};
    padding: 6px;
    width: 100%;
  }
  @container support-ticket-detail (max-width: 970px) {
    h3 {
      width: 100%;
      border: none;
    }
    > :not(h3) {
      flex-basis: 40%;
    }
    fieldset {
      width: 100%;
    }
  }
  @container support-ticket-detail (max-width: 460px) {
    > :not(h3) {
      flex-basis: 100%;
    }
  }
`;

export const StyledTicketSplitLayout = styled.div`
  display: grid;
  gap: var(--gap);
  grid-template-columns: minmax(0, 1fr);
  @container support-ticket-detail (min-width: 780px) {
    flex: 1;
    min-height: 360px;
    grid-template-columns: minmax(0, 5fr) minmax(0, 4fr);
    grid-template-rows: minmax(0, 1fr);
  }
`;

export const StyledTicketDetails = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--gap);
  @container support-ticket-detail (min-width: 780px) {
    overflow: auto;
    scrollbar-width: thin;
  }
  > * {
    flex-shrink: 0;
  }
`;

export const StyledTicketFields = styled.dl`
  margin: 0;
`;
export const StyledTicketFieldRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 35fr) minmax(0, 65fr);
  gap: 12px;
  padding: var(--row-pad) 0;
  & + & {
    border-top: 1px solid ${themeCssVariables.border.color.medium};
  }
  dt {
    color: ${themeCssVariables.font.color.secondary};
  }
  dd {
    margin: 0;
  }
`;

export const StyledTicketDisclosure = styled.details`
  background: ${themeCssVariables.background.secondary};
  border-radius: 14px;
  border: 1px solid ${themeCssVariables.border.color.medium};
  padding: var(--block-pad) var(--pad);
  > summary {
    display: flex;
    align-items: center;
    gap: 14px;
    font-size: 18px;
    font-weight: 600;
  }
  summary svg:last-child {
    margin-left: auto;
  }
  &[open] summary svg:last-child {
    transform: rotate(180deg);
  }
  > div {
    position: relative;
    margin: var(--title-gap) 0 0 9px;
    padding: 0 0 8px 22px;
    border: 0;
    border-left: 1px solid ${themeCssVariables.border.color.medium};
  }
  > div::before {
    content: '';
    position: absolute;
    left: -7px;
    top: 3px;
    width: 9px;
    height: 9px;
    border: 2px solid ${themeCssVariables.color.blue};
    border-radius: 50%;
    background: ${themeCssVariables.background.secondary};
  }
  time {
    color: ${themeCssVariables.font.color.secondary};
    font-size: 13px;
  }
`;

export const StyledTicketChat = styled(StyledTicketCard)`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  background: ${themeCssVariables.background.primary};
  @container support-ticket-detail (max-width:779px) {
    height: clamp(460px, 74dvh, 680px);
  }
`;
export const StyledTicketChatHeader = styled(StyledTicketSectionTitle)`
  background: ${themeCssVariables.background.secondary};
  padding: var(--block-pad) var(--pad);
  margin: 0;
  border-bottom: 1px solid ${themeCssVariables.border.color.medium};
`;
export const StyledTicketChatMessages = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: auto;
  padding: var(--block-pad) var(--pad);
`;
export const StyledTicketEmpty = styled.div`
  margin: auto;
  text-align: center;
  display: grid;
  justify-items: center;
  gap: 10px;
  max-width: 420px;
  svg {
    color: ${themeCssVariables.IllustrationIcon.color.blue};
    margin-bottom: 18px;
    max-width: 100%;
  }
  strong {
    font-size: 18px;
  }
  span {
    color: ${themeCssVariables.font.color.secondary};
  }
  @media (max-height: 920px) {
    svg {
      height: clamp(48px, 9dvh, 82px);
      margin: 0;
    }
    strong {
      font-size: 16px;
    }
  }
`;
export const StyledTicketChatMessage = styled.div`
  display: grid;
  align-items: start;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  time {
    color: ${themeCssVariables.font.color.secondary};
    font-size: 12px;
  }
  .message p,
  pre {
    white-space: pre-wrap;
    margin: 0;
  }
  .message a,
  .message button {
    color: ${themeCssVariables.color.blue11};
    text-decoration: underline;
  }
  .message button {
    max-width: 100%;
    text-align: left;
    overflow-wrap: anywhere;
  }
`;
export const StyledTicketChatAuthor = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 5px;
`;
export const StyledTicketChatFooter = styled.div`
  margin: 10px;
  padding: 0 12px;
  border: 1px solid ${themeCssVariables.border.color.medium};
  background: ${themeCssVariables.background.secondary};
  border-radius: 12px;
  min-width: 0;
  &:focus-within {
    border-color: ${themeCssVariables.color.blue};
  }
  form > div {
    display: flex;
    align-items: center;
    padding: 7px 0;
    flex-wrap: wrap;
  }
  form > div:first-child {
    border-bottom: 1px solid ${themeCssVariables.border.color.medium};
  }
  form > div:last-child {
    border-top: 1px solid ${themeCssVariables.border.color.medium};
  }
  button:not(.primary),
  label {
    padding: 7px;
    display: flex;
  }
  button:nth-child(5) {
    margin-left: 8px;
    border-left: 1px solid ${themeCssVariables.border.color.medium};
    border-radius: 0;
  }
  button.primary {
    margin-left: auto;
    padding: 8px 14px;
  }
  textarea {
    background: transparent;
    border: 0;
    color: inherit;
    display: block;
    font: inherit;
    resize: none;
    width: 100%;
    box-sizing: border-box;
    padding: 14px 6px;
    height: clamp(74px, 15dvh, 164px);
    @media (max-height: 920px) {
      height: clamp(68px, 12dvh, 110px);
    }
  }
  textarea::placeholder {
    color: ${themeCssVariables.font.color.tertiary};
  }
  textarea:focus {
    outline: 0;
  }
  label {
    position: relative;
  }
  select {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
  }
  label:focus-within {
    outline: 2px solid ${themeCssVariables.color.blue};
  }
`;
