import type { Metadata } from 'next';
import GlobalSellerChatbot from '@/components/GlobalSellerChatbot';
import MicrosoftClarity from '@/components/MicrosoftClarity';
import './globals.css';

export const metadata: Metadata = {
  title: 'KadaLink | Instant WhatsApp & Instagram Ordering Store',
  description: 'Turn your WhatsApp & Instagram into an instant ordering store in 2 minutes. Start your store at zero cost. Built for home entrepreneurs worldwide.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col antialiased">
        {children}
        <GlobalSellerChatbot />
        <MicrosoftClarity />
      </body>
    </html>
  );
}
