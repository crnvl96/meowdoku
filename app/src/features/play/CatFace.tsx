import type { ReactElement } from 'react'

export type CatFaceProps = {
  readonly className?: string | undefined
}

export function CatFace({ className }: CatFaceProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 19 13 5l14 9a27 27 0 0 1 10 0l14-9 1 14c4 4 6 10 6 16 0 13-11 23-26 23S6 48 6 35c0-6 2-12 6-16Z"
        fill="#2c292e"
        stroke="#2c292e"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path d="m16 16 1-7 8 5Z" fill="#ea94a7" />
      <path d="m48 16-1-7-8 5Z" fill="#ea94a7" />
      <path
        d="M18 39c0-5 5-8 10-7 2 1 3 2 4 4 1-2 2-3 4-4 5-1 10 2 10 7 0 9-6 16-14 16s-14-7-14-16Z"
        fill="#fff8f2"
      />
      <ellipse cx="23" cy="31" fill="#fff8f2" rx="5.5" ry="6.5" />
      <ellipse cx="41" cy="31" fill="#fff8f2" rx="5.5" ry="6.5" />
      <circle cx="24.5" cy="32" fill="#2c292e" r="3" />
      <circle cx="39.5" cy="32" fill="#2c292e" r="3" />
      <circle cx="25.5" cy="31" fill="#ffffff" r="1" />
      <circle cx="38.5" cy="31" fill="#ffffff" r="1" />
      <path
        d="M16 42c1.8 1 4 0 4-2-2.2-.8-3.7 0-4 2Zm32 0c-1.8 1-4 0-4-2 2.2-.8 3.7 0 4 2Z"
        fill="#ea94a7"
        opacity="0.7"
      />
      <path d="M29 39h6l-3 3Z" fill="#ea94a7" />
      <path
        d="M32 42v2m0 0c-1.4 2-3.7 2-4.8.6M32 44c1.4 2 3.7 2 4.8.6"
        fill="none"
        stroke="#6d4c32"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  )
}
