import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Request a Quote & Upload Artwork | Fast London Signage (E7 8JF)',
  description:
    'Request an instant trade signage quote or upload print-ready PDF / WeTransfer artwork for store pickup at 75 Green Street, London E7 8JF or fast delivery across London.',
  alternates: { canonical: '/quote' },
};

export default function QuoteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
