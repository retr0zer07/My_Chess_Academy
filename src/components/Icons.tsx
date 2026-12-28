export type IconName =
  | 'king'
  | 'pawn'
  | 'rook'
  | 'bolt'
  | 'clock'
  | 'cross'
  | 'diamond'
  | 'check'
  | 'sun'
  | 'moon'
  | 'trend'
  | 'external'
  | 'rotate'

const paths: Record<IconName, string> = {
  king: 'M12 2v6.5M9.5 4.5h5M12 8.5c-1.5-2-6-2.5-7.5.5-1.2 2.6 1 5 2.5 7h10c1.5-2 3.7-4.4 2.5-7-1.5-3-6-2.5-7.5-.5ZM12 8.5V16M6.5 20.5h11',
  pawn: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM8.5 10.5h7M10.5 10.5c0 3-1 5-2.5 6.5h8c-1.5-1.5-2.5-3.5-2.5-6.5M6.5 20.5h11',
  rook: 'M6 4h2.5v2h2V4h3v2h2V4H18v5l-2 1.5v6H8v-6L6 9ZM6 20.5h12',
  bolt: 'M13 3 5 13.5h6L10 21l9-11.5h-6Z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2',
  cross: 'm6 6 12 12M18 6 6 18',
  diamond: 'M12 3.5 20.5 12 12 20.5 3.5 12Z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
  trend: 'm4 17 6-6 4 4 6.5-7.5M15 7h5.5v5.5',
  external: 'm8 16 9-9M9.5 7H17v7.5',
  rotate: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4v5h-5',
}

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M18 56v-5h4c0-9 9-12 10-20-3 2-6 3-8 5-2 3-6 4-9 1-2-2-2-5 0-8 4-6 5-11 10-15l1-7 6 5c12 1 19 11 19 24 0 6-1 11-2 15h4v5ZM28 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"
      />
    </svg>
  )
}
