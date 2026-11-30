import { ShopView } from '@/views/shop';

export const metadata = { title: 'Más vendidos · RPM' };

export default function Page() {
  return <ShopView section="best" />;
}
