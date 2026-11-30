'use client';
import { Heart } from 'lucide-react';
import { favorites, useFavorites } from '@/entities/favorite';

/** Corazón para guardar o quitar un producto de favoritos. */
export function FavoriteButton({ id, name, className = 'r7-card-heart' }: { id: number; name: string; className?: string }) {
  const liked = useFavorites().includes(id);
  return (
    <button className={className} aria-pressed={liked} aria-label={`${liked ? 'Quitar de' : 'Agregar a'} favoritos: ${name}`} onClick={() => favorites.toggle(id)}>
      <Heart size={16} aria-hidden />
    </button>
  );
}
