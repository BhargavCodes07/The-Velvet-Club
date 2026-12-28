import React from 'react';

export default function Logo({ size = 38 }) {
  return <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M24 2H58Q62 2 62 6V40Q62 62 40 62H6Q2 62 2 58V24Q2 2 24 2Z" fill="#49235F" stroke="#C8B99F" strokeWidth="2" />
    <path d="M14 18H27L33 40L43 18H50L34 50H28Z" fill="#F2EDE4" />
    <path d="M50 8l1.8 4.2L56 14l-4.2 1.8L50 20l-1.8-4.2L44 14l4.2-1.8Z" fill="#C8B99F" />
  </svg>;
}
