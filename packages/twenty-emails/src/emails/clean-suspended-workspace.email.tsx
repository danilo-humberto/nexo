import { Trans } from '@lingui/react';
import { NexoEmail, getEmailServerUrl } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type CleanSuspendedWorkspaceEmailProps = {
  daysSinceInactive: number;
  userName: string;
  workspaceDisplayName: string | undefined;
  locale: keyof typeof APP_LOCALES;
};

export const CleanSuspendedWorkspaceEmail = ({
  daysSinceInactive,
  userName,
  workspaceDisplayName,
  locale,
}: CleanSuspendedWorkspaceEmailProps) => {
  const i18n = createI18nInstance(locale);

  return (
    <NexoEmail
      locale={locale}
      illustration="closed"
      title={i18n._('Your workspace has been deleted')}
      description={
        <>
          {userName?.length > 1 ? (
            <Trans id="Hi {userName}," values={{ userName }} />
          ) : (
            <Trans id="Hello," />
          )}
          <br />
          <br />
          <Trans
            id="Your workspace <0>{workspaceDisplayName}</0> has now been permanently deleted — it was paused {daysSinceInactive} days ago and wasn't reactivated in time."
            values={{ workspaceDisplayName, daysSinceInactive }}
            components={{ 0: <b /> }}
          />
          <br />
          <br />
          <Trans id="Its data has been removed and can no longer be recovered." />
          <br />
          <br />
          <Trans id="If you'd ever like to give Nexo another try, you can start a fresh workspace in minutes — we'd love to have you back." />
        </>
      }
      action={i18n._('Start a new workspace')}
      href={getEmailServerUrl()}
    />
  );
};

CleanSuspendedWorkspaceEmail.PreviewProps = {
  daysSinceInactive: 1,
  userName: 'John Doe',
  workspaceDisplayName: 'My Workspace',
  locale: 'en',
};

export default CleanSuspendedWorkspaceEmail;
