'use client';
import type { Product } from '@/entities/product';
import { HomeHero } from '@/widgets/home-hero';
import { BenefitsBento } from '@/widgets/benefits-bento';
import { CategoryTiles } from '@/widgets/category-tiles';
import { HomeCatalog } from '@/widgets/home-catalog';
import { KrediBanner } from '@/widgets/kredi-banner';
import { PopularProducts } from '@/widgets/popular-products';
import { DealBanner } from '@/widgets/deal-banner';
import { BuyingGuide } from '@/widgets/buying-guide';
import { BranchStores } from '@/widgets/branch-stores';
import { HelpServices } from '@/widgets/help-services';
import { ProductCard } from '@/widgets/product-card';

const card = (p: Product) => <ProductCard product={p} />;

/** Página de inicio. */
export function HomeView() {
  return (
    <div className="r6-home r5-container">
      <HomeHero />
      <BenefitsBento />
      <CategoryTiles />
      <HomeCatalog renderCard={card} />
      <KrediBanner />
      <PopularProducts renderCard={card} />
      <DealBanner />
      <BuyingGuide />
      <BranchStores />
      <HelpServices />
    </div>
  );
}
