import React from 'react';

interface BrandMarkProps {
  dark?: boolean;
  size?: number;
}

export function BrandMark({ dark = false, size = 21 }: BrandMarkProps) {
  return (
    <span
      className={`sf-brand ${dark ? 'sf-brand--dark' : ''}`}
      style={{ fontSize: `${size}px` }}
    >
      Shaadi<em>Flow</em>
    </span>
  );
}
