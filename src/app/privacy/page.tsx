import type { Metadata } from 'next';
import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata: Metadata = { title: 'Privacy Policy | KadaLink', description: 'How KadaLink handles seller, storefront and order information.' };

export default function PrivacyPage() {
  return (
    <PublicInfoLayout title="Privacy policy">
      <p>This policy covers KadaLink’s website, seller accounts, publicly shared stores and its ChatGPT integration.</p>
      <h2>Information used to provide the service</h2>
      <p>Account information includes your name, email, optional profile photo, business contact details and preferences. Google sign-in shares basic profile information with KadaLink. An email/password account uses a password hash for authentication. Authentication also uses cookies and OAuth authorization records.</p>
      <p>Seller information includes store names, descriptions, business WhatsApp numbers, products, prices, uploaded images and delivery or payment preferences. Information necessary for a published storefront, including its business contact number and catalog, is visible to visitors.</p>
      <p>Orders can contain a customer’s name, phone number, order details, delivery address, notes and order status. This information is used for order fulfillment, including sharing the order with the seller through WhatsApp. Technical request and usage information can be processed for service operation, security and diagnostics.</p>
      <h2>Using KadaLink from ChatGPT</h2>
      <p>If a seller authorizes the integration, it receives the requests and information needed to perform the requested storefront action. The read permission enables retrieving seller information; the write permission enables changes such as publishing stores, editing products and updating orders. Relevant results and errors are returned to ChatGPT. Do not provide passwords or verification codes in chat.</p>
      <h2>Service providers and recipients</h2>
      <p>The service uses hosting and storage providers, including Vercel and Neon when configured, Google for Google sign-in, and WhatsApp when a customer or seller elects to use a WhatsApp link. Optional analytics or AI functions on the website can use additional analytics and AI providers when configured. These services have their own privacy terms. Customers should review the seller’s own privacy and order arrangements.</p>
      <h2>Retention and deletion</h2>
      <p>The current storefront implementation retains account, catalog, order and media records without a scheduled automatic expiry. Closing a store through the website or ChatGPT hides its public storefront; the closed record can remain stored. Removing a product removes it from the catalog, but does not necessarily remove an uploaded image or previous order record. Authorization codes and tokens have defined validity periods, which are separate from record retention.</p>
      <p>To request access, correction or removal of retained records, images or your account, email KadaLink support. Removing the ChatGPT connection stops future access once its authorization is invalidated; it does not itself erase information held in KadaLink or ChatGPT. Records may be retained where needed for legal obligations, security or resolving disputes.</p>
      <h2>Contact</h2>
      <p>Privacy questions and requests can be sent to <a href="mailto:easykadalink@gmail.com">easykadalink@gmail.com</a>. Do not send credentials or payment card details.</p>
    </PublicInfoLayout>
  );
}
