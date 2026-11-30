import type { Metadata } from 'next';
import CommercialLanding from '@/components/CommercialLanding';

export const metadata: Metadata = {
  title: 'Kotoduo – Productora Publicitaria Integral & Confecciones | Temuco y todo Chile',
  description:
    'Más de 20 años fabricando e instalando letreros, vestuario corporativo y deportivo, merchandising e imprenta en Temuco, Nueva Imperial y todo Chile.',
};

export default function MiPaginaWebPage() {
  return <CommercialLanding />;
}
