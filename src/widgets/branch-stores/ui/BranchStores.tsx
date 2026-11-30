'use client';
import { Check, Store } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useChangeBranch } from '@/features/change-branch';
import { SectionHead } from '@/shared/ui';

// Fotos ilustrativas (Unsplash, ver ASSETS.md) hasta tener fotografías de cada tienda.
const branchPhotos = ['branch-1', 'branch-2', 'branch-3'];

/** Nuestras sucursales: al tocar una tarjeta se elige esa sucursal. */
export function BranchStores() {
  const { config, branchIndex } = useCatalog();
  const change = useChangeBranch();
  if (!config.branches.length) return null;
  return (
    <section className="r7-section" aria-labelledby="r7-stores-title">
      <SectionHead id="r7-stores-title" kicker="Retira en tienda" title="Nuestras sucursales" />
      <div className="r7-stores">
        {config.branches.map((b, i) => {
          const mine = i === branchIndex;
          return (
            <button key={b.id} className={`r7-store${mine ? ' is-mine' : ''}`} aria-pressed={mine} onClick={() => change(i)}>
              <span className="r7-store-photo"><img src={`/images/rpm/${branchPhotos[i % branchPhotos.length]}.webp`} alt="" width={960} height={720} loading="lazy" decoding="async" /></span>
              <span className="r7-store-badge" aria-hidden="true">RPM</span>
              <span className="r7-store-body">
                <strong>{b.name}</strong>
                {b.address && <span>{b.address}</span>}
                <em>{mine ? <Check size={16} aria-hidden /> : <Store size={16} aria-hidden />}{mine ? 'Tu sucursal' : 'Retira aquí tu cotización'}</em>
                {b.hours && <small>{b.hours}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
