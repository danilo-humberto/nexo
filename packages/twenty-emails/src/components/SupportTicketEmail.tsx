import { NexoEmail } from 'src/components/NexoEmail';

type SupportTicketEmailProps = {
  illustration:
    | 'opening'
    | 'reply'
    | 'forwarded'
    | 'progress'
    | 'resumed'
    | 'reopened'
    | 'waiting'
    | 'resolved'
    | 'closed';
  title: string;
  lead: string;
  subject: string;
  instruction: string;
  status: string;
  waiting: boolean;
  protocol: string;
  trackingUrl: string;
  trackingNotice?: string;
  serverUrl: string;
};

export const SupportTicketEmail = ({
  illustration,
  title,
  lead,
  subject,
  instruction,
  status,
  waiting,
  protocol,
  trackingUrl,
  trackingNotice,
  serverUrl,
}: SupportTicketEmailProps) => {
  return (
    <NexoEmail
      locale="pt-BR"
      serverUrl={serverUrl}
      illustration={illustration}
      title={title}
      description={
        <>
          {lead} <strong>{subject}</strong>. {instruction}
        </>
      }
      href={trackingUrl}
      action="Acompanhar chamado"
      footer={
        trackingNotice
          ? undefined
          : 'Para sua segurança, não compartilhe este link.'
      }
    >
      <div>
        <span
          style={{
            display: 'inline-block',
            borderRadius: 20,
            padding: '6px 12px',
            fontSize: 13,
            fontWeight: 600,
            color: waiting ? '#804612' : '#075f59',
            backgroundColor: waiting ? '#fff0d3' : '#def6ed',
          }}
        >
          ●&nbsp; {status}
        </span>
      </div>
      <div style={{ margin: '15px 0 4px', fontSize: 13, color: '#587074' }}>
        Protocolo
      </div>
      <div style={{ fontSize: 15, wordBreak: 'break-all' }}>{protocol}</div>
      {trackingNotice && (
        <div
          style={{
            marginTop: 20,
            padding: '12px 16px',
            borderRadius: 8,
            backgroundColor: '#fff5dc',
            color: '#69400d',
            fontSize: 14,
            lineHeight: '21px',
          }}
        >
          <strong>Aviso de segurança</strong>
          <br />
          {trackingNotice}
        </div>
      )}
    </NexoEmail>
  );
};
