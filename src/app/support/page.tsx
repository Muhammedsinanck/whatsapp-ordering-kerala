import type { Metadata } from 'next';
import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata: Metadata = { title: 'Support | KadaLink', description: 'Contact KadaLink support.' };

export default function SupportPage() {
  return (
    <PublicInfoLayout title="How can we help?">
      <p>Contact KadaLink for seller account, storefront, orders, product catalog and ChatGPT connection questions.</p>
      <a href="mailto:easykadalink@gmail.com" className="inline-block rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold">easykadalink@gmail.com</a>
      <h2>What to include</h2>
      <p>Include your account email, store link if relevant, and a description of the problem. Never include your password, verification code, access token or payment card details.</p>
      <h2>Privacy requests</h2>
      <p>Contact the same address to request access to or removal of personal information associated with your account. We may need to verify your identity before handling a request.</p>
      <h2>Ordering from a seller</h2>
      <p>For product availability, delivery, cancellations or a refund for an order from a seller, contact that seller using the details on their storefront. KadaLink support can help with a technical problem on the site.</p>
    </PublicInfoLayout>
  );
}
