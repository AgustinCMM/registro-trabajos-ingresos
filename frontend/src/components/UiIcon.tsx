import type { ReactNode, SVGProps } from 'react';

export type UiIconName =
  | 'edit'
  | 'clock'
  | 'euro'
  | 'bolt'
  | 'search'
  | 'filter'
  | 'chevronDown'
  | 'chevronRight'
  | 'shield'
  | 'lock'
  | 'switch'
  | 'play'
  | 'dot'
  | 'circleCheck';

interface UiIconProps extends SVGProps<SVGSVGElement> {
  name: UiIconName;
}

const iconPaths: Record<UiIconName, ReactNode> = {
  edit: <><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  euro: <><path d="M4 10h12" /><path d="M4 14h9" /><path d="M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2" /></>,
  bolt: <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  shield: <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  lock: <><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  switch: <><path d="m16 3 4 4-4 4" /><path d="M20 7H4" /><path d="m8 21-4-4 4-4" /><path d="M4 17h16" /></>,
  play: <><circle cx="12" cy="12" r="10" /><polygon points="10 8 16 12 10 16 10 8" /></>,
  dot: <circle cx="4" cy="4" r="3" />,
  circleCheck: <><circle cx="12" cy="12" r="10" /><path d="m8 12 2.5 2.5L16 9" /></>,
};

export function UiIcon({ name, ...props }: UiIconProps) {
  return (
    <svg
      width={name === 'dot' || name === 'shield' || name === 'lock' || name === 'switch' || name === 'play' ? (name === 'dot' ? 8 : 14) : 16}
      height={name === 'dot' || name === 'shield' || name === 'lock' || name === 'switch' || name === 'play' ? (name === 'dot' ? 8 : 14) : 16}
      viewBox="0 0 24 24"
      fill={name === 'dot' ? 'currentColor' : 'none'}
      stroke={name === 'dot' ? 'none' : 'currentColor'}
      strokeWidth={name === 'edit' || name === 'clock' || name === 'euro' || name === 'bolt' ? 1.75 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {iconPaths[name]}
    </svg>
  );
}
