import type { Metadata } from 'next';
import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata: Metadata = { title: 'Terms of Service | KadaLink', description: 'Conditions for using KadaLink storefronts and the ChatGPT integration.' };

export default function TermsPage() {
  return (
    <PublicInfoLayout title="Terms of service">
      <h2>The service</h2>
      <p>KadaLink provides tools for independent sellers to create and manage online storefronts. The ChatGPT integration allows authorized sellers to perform supported actions on their accounts. Use an account you are entitled to control, review information before publishing, and keep your account secure.</p>
      <h2>Seller responsibilities</h2>
      <p>Sellers are responsible for their store information, product availability, pricing, photos, business contact details and compliance with laws that apply to their products. Only list lawful physical products you are authorized to sell. Do not provide misleading information, list prohibited or regulated goods through the integration, infringe intellectual property, impersonate others or abuse the service.</p>
      <h2>Orders and payments</h2>
      <p>Customers contact sellers through the storefront and WhatsApp. The seller is responsible for fulfillment, order communication, cancellations and any refunds applicable to their goods. Payment arrangements between buyer and seller are handled outside the ChatGPT integration. Any KadaLink subscription is arranged directly with KadaLink under the terms provided at purchase. Do not enter financial account credentials or payment card details into the integration.</p>
      <h2>Published content and automated changes</h2>
      <p>Publishing a store makes its catalog and business contact information visible. Review AI-assisted content, prices, product photos and edits before approving a change. You may manage or close a store from the website or through supported authorized tools.</p>
      <h2>Support and privacy</h2>
      <p>For account assistance or concerns about these terms, email <a href="mailto:easykadalink@gmail.com">easykadalink@gmail.com</a>. See the <a href="/privacy">privacy policy</a> for information about data handling.</p>
    </PublicInfoLayout>
  );
}
