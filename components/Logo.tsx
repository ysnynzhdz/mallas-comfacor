/** Sello de MALLAS COMFACOR: tres franjas verticales verde, azul y naranja, como la fachada de la sede. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <rect x="1" y="1" width="38" height="38" rx="7" fill="#ffffff" />
      <rect x="7" y="8" width="8" height="24" rx="2" fill="#2e9e4a" />
      <rect x="16" y="8" width="8" height="24" rx="2" fill="#1e4fa3" />
      <rect x="25" y="8" width="8" height="24" rx="2" fill="#f29a1f" />
    </svg>
  );
}
