import React from 'react';

export function BrandLogo({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M21 9.5H13.5C10.7386 9.5 8.5 11.7386 8.5 14.5V17.5C8.5 20.2614 10.7386 22.5 13.5 22.5H21"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect x="17.5" y="13" width="6.5" height="6" rx="1.75" fill="currentColor" />
    </svg>
  );
}
