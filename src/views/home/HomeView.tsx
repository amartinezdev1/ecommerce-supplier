'use client';
import { Fragment, type ReactNode } from 'react';
import { useHome } from '@/entities/catalog';
import type { Product } from '@/entities/product';
import { HomeHero } from '@/widgets/home-hero';
import { BenefitsBento } from '@/widgets/benefits-bento';
import { CategoryTiles } from '@/widgets/category-tiles';
import { HomeCatalog } from '@/widgets/home-catalog';
import { KrediBanner } from '@/widgets/kredi-banner';
import { PopularProducts } from '@/widgets/popular-products';
import { DealBanner } from '@/widgets/deal-banner';
import { BuyingGuide } from '@/widgets/buying-guide';
import { HelpServices } from '@/widgets/help-services';
import { ProductCard } from '@/widgets/product-card';

const card = (p: Product) => <ProductCard product={p} />;

const sections: Record<string, ReactNode> = {
  hero: <HomeHero />, benefits: <BenefitsBento />, categories: <CategoryTiles />, catalog: <HomeCatalog renderCard={card} />, kredi: <KrediBanner />,
  popular: <PopularProducts renderCard={card} />, deal: <DealBanner />, guide: <BuyingGuide />, help: <HelpServices />,
};

/** Página de inicio: las secciones visibles, en el orden que define la administración. */
export function HomeView() {
  const { order, hidden } = useHome();
  return <div className="r6-home r5-container">{order.filter(id => !hidden.includes(id)).map(id => <Fragment key={id}>{sections[id]}</Fragment>)}</div>;
}
