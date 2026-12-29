/**
 * Fotografía de producto o de interfaz.
 * - Claves de demostración (p1…p10, hero): imagen local en /images/rpm.
 * - Fotos subidas (/media/…) o enlaces HTTPS: se usan tal cual.
 * - Otras claves (google, apple…): recorte del atlas incrustado en la hoja de estilos.
 */
const photoAssets: Record<string, { width: number; height: number; position: string }> = {
  hero: { width: 2400, height: 1800, position: '65% 50%' },
  p1: { width: 1600, height: 2400, position: '50% 57%' },
  p2: { width: 1600, height: 2400, position: '50% 62%' },
  p3: { width: 1600, height: 2399, position: '55% 56%' },
  p4: { width: 1600, height: 2400, position: '50% 62%' },
  p5: { width: 1600, height: 1067, position: '50% 60%' },
  p6: { width: 1600, height: 900, position: '50% 50%' },
  p7: { width: 1600, height: 2400, position: '50% 65%' },
  p8: { width: 1600, height: 1067, position: '50% 50%' },
  p9: { width: 1600, height: 1201, position: '50% 45%' },
  p10: { width: 1600, height: 2221, position: '45% 53%' },
};
const crops: Record<string, [number, number, number, number]> = {
  google: [564, 1215, 77, 25],
  apple: [564, 1245, 77, 24],
  p1: [34, 648, 123, 114],
};

export function Photo({ src: key, label, className = '' }: { src: string; label: string; className?: string }) {
  // Fotos de detalle de los productos de muestra (p1-2, p1-3…): recortes de su foto principal.
  const asset = photoAssets[key] || (/^p\d+-[2-4]$/.test(key) ? { width: 1200, height: 1020, position: '50% 50%' } : undefined);
  const external = key.startsWith('/media/') || key.startsWith('https://');
  if (asset || external) {
    const width = asset?.width || 1200, height = asset?.height || 1200;
    return (
      <div className={`r5-photo rpm-image ${className}`} style={{ aspectRatio: `${width}/${height}`, ['--photo-position' as string]: asset?.position || '50% 50%' }}>
        <img src={asset ? `/images/rpm/${key}.webp` : key} alt={label} width={width} height={height} loading={key === 'hero' ? 'eager' : 'lazy'} decoding="async" />
      </div>
    );
  }
  const [x, y, w, h] = crops[key] || crops.p1;
  return (
    <div className={`r5-photo ${className}`} role="img" aria-label={label}
      style={{ aspectRatio: `${w}/${h}`, backgroundSize: `${(736 / w) * 100}% ${(1307 / h) * 100}%`, backgroundPosition: `${(x / (736 - w)) * 100}% ${(y / (1307 - h)) * 100}%` }} />
  );
}
