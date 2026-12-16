import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  IconBold,
  IconItalic,
  IconStrikethrough,
  IconLink,
  IconList,
  IconListNumbers,
  IconPaperclip,
  IconSend,
} from 'twenty-ui/icon';

type TicketFile = { id: string; label: string };
const MAX_LENGTH = 20000;

export const TicketMessage = ({
  body,
  files,
  onDownload,
}: {
  body: string;
  files: TicketFile[];
  onDownload: (id: string, label: string) => void;
}) => (
  <div className="message">
    <Markdown
      remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
      allowedElements={[
        'p',
        'strong',
        'em',
        'del',
        'a',
        'ul',
        'ol',
        'li',
        'br',
        'code',
        'pre',
      ]}
      unwrapDisallowed
      components={{
        a: ({ href, children }) => {
          const file = files.find(({ id }) => href === '#attachment-' + id);
          if (file)
            return (
              <button
                type="button"
                onClick={() => onDownload(file.id, file.label)}
              >
                <IconPaperclip size={15} />
                {file.label}
              </button>
            );
          return href && /^https?:\/\//i.test(href) ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ) : (
            <>{children}</>
          );
        },
      }}
    >
      {body.replace(/</g, '&lt;').replace(/!\[/g, '\\![')}
    </Markdown>
  </div>
);

export const TicketComposer = ({
  body,
  onChange,
  disabled,
  onSend,
  files,
}: {
  body: string;
  onChange: (value: string) => void;
  disabled: boolean;
  onSend: () => void;
  files: TicketFile[];
}) => {
  const { t } = useLingui();
  const input = useRef<HTMLTextAreaElement>(null);
  const [tooLong, setTooLong] = useState(false);
  const insert = (
    prefix: string,
    suffix = '',
    placeholder = '',
    list?: 'ordered' | 'bullet',
  ) => {
    const area = input.current;
    if (!area) return;
    const start = list
      ? body.slice(0, area.selectionStart).lastIndexOf('\n') + 1
      : area.selectionStart;
    const end = area.selectionEnd;
    const selected = body.slice(start, end);
    const text = list
      ? selected
          .split('\n')
          .map(
            (line, index) =>
              (list === 'bullet' ? '- ' : String(index + 1) + '. ') + line,
          )
          .join('\n')
      : prefix + (selected || placeholder) + suffix;
    const next = body.slice(0, start) + text + body.slice(end);
    setTooLong(next.length > MAX_LENGTH);
    if (next.length > MAX_LENGTH) return;
    onChange(next);
    area.focus();
    requestAnimationFrame(() =>
      area.setSelectionRange(
        start + (list ? text.length : prefix.length),
        start + text.length - suffix.length,
      ),
    );
  };
  const tools = [
    {
      Icon: IconBold,
      label: t`Negrito`,
      run: () => insert('**', '**', t`texto`),
    },
    {
      Icon: IconItalic,
      label: t`Itálico`,
      run: () => insert('*', '*', t`texto`),
    },
    {
      Icon: IconStrikethrough,
      label: t`Tachado`,
      run: () => insert('~~', '~~', t`texto`),
    },
    {
      Icon: IconLink,
      label: t`Inserir link`,
      run: () => insert('[', '](https://)', t`link`),
    },
    {
      Icon: IconList,
      label: t`Lista com marcadores`,
      run: () => insert('', '', '', 'bullet'),
    },
    {
      Icon: IconListNumbers,
      label: t`Lista numerada`,
      run: () => insert('', '', '', 'ordered'),
    },
  ];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <div>
        {tools.map(({ Icon, label, run }) => (
          <button
            key={label}
            type="button"
            disabled={disabled}
            title={label}
            aria-label={label}
            onClick={run}
          >
            <Icon size={19} />
          </button>
        ))}
      </div>
      <textarea
        ref={input}
        aria-label={t`Resposta`}
        placeholder={t`Escreva uma resposta…`}
        required
        maxLength={MAX_LENGTH}
        value={body}
        disabled={disabled}
        onChange={(event) => {
          setTooLong(false);
          onChange(event.target.value);
        }}
      />
      {tooLong && (
        <span role="alert">{t`A resposta ultrapassa o limite de 20.000 caracteres.`}</span>
      )}
      <div>
        {files.length > 0 && (
          <label title={t`Referenciar anexo do chamado`}>
            <IconPaperclip size={21} />
            <select
              disabled={disabled}
              aria-label={t`Referenciar anexo do chamado`}
              value=""
              onChange={(e) => {
                const file = files.find(({ id }) => id === e.target.value);
                if (file)
                  insert(
                    '[' +
                      file.label.replace(/[[\]\\]/g, '\\$&') +
                      '](#attachment-' +
                      file.id +
                      ') ',
                  );
              }}
            >
              <option disabled value="">{t`Anexos do chamado`}</option>
              {files.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="submit"
          className="primary"
          disabled={disabled || !body.trim()}
        >
          <IconSend size={19} />
          {t`Enviar resposta`}
        </button>
      </div>
    </form>
  );
};
