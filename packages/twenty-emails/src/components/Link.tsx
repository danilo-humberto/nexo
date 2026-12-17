import { type JSX } from 'react';
import { Link as EmailLink } from 'react-email';

const linkStyle = {
  textDecoration: 'underline',
  wordBreak: 'break-all' as const,
};

type LinkProps = {
  value: JSX.Element | JSX.Element[] | string;
  href: string;
  color?: string;
};

export const Link = ({ value, href, color }: LinkProps) => {
  return (
    <EmailLink
      href={href}
      style={{
        ...linkStyle,
        color: color ?? '#075f59',
      }}
    >
      {value}
    </EmailLink>
  );
};
