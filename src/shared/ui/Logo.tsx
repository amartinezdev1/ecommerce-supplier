import Link from 'next/link';

export function Logo({ label = 'RPM Rebajas por Minuto, inicio' }: { label?: string }) {
  return (
    <Link href="/" className="r5-logo rpm-link" aria-label={label}>
      <span className="r5-logo-mark"><b>RPM</b><small>DISTRIBUIDORA</small></span>
      <span className="r5-logo-name">REBAJAS<br />POR<br />MINUTO</span>
    </Link>
  );
}
