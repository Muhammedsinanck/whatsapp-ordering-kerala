import type { Metadata } from 'next';
import Link from 'next/link';
import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata: Metadata = {
  title: 'KadaLink for ChatGPT | KadaLink',
  description: 'Manage your KadaLink storefront and products from a connected ChatGPT account.',
};

export default function ChatGPTInfo() {
  return (
    <PublicInfoLayout title="KadaLink for ChatGPT">
      <p>Create and manage a storefront for your small business using your KadaLink seller account. Customers can browse physical products and contact the seller on WhatsApp.</p>
      <h2>What you can do</h2>
      <ul>
        <li>Publish a storefront with your business name, WhatsApp number and products.</li>
        <li>Manage products, prices, availability, photos and store settings.</li>
        <li>Review incoming orders and update their status.</li>
        <li>Retrieve your storefront link and sharing information.</li>
      </ul>
      <h2>Connect securely</h2>
      <p>The integration requires authorization to read or manage your seller account. Sign in on KadaLink and review the requested permissions. Your password should never be entered into a chat message.</p>
      <p>Customers order through the seller’s storefront and WhatsApp. Any KadaLink subscription is arranged separately on KadaLink. This integration does not buy a subscription, initiate a payment or send WhatsApp messages.</p>
      <Link href="/support" data-ai-target="nav-chatgpt-help" data-ai-action="Open KadaLink support">Get help with your connection</Link>
    </PublicInfoLayout>
  );
}
