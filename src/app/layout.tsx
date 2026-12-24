import type { Metadata } from 'next';
import GlobalSellerChatbot from '@/components/GlobalSellerChatbot';
import MicrosoftClarity from '@/components/MicrosoftClarity';
import AiCursorOverlay from '@/components/AiCursorOverlay';
import SafeBoundary from '@/components/SafeBoundary';
import { GuidedTourProvider } from '@/components/GuidedTourProvider';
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
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col antialiased" suppressHydrationWarning>
        <SafeBoundary scope="guided-tour">
          <GuidedTourProvider>
            {children}
          </GuidedTourProvider>
        </SafeBoundary>
        {/* Isolated so a crash in the assistant or cursor can never blank the page the seller is on */}
        <SafeBoundary scope="assistant">
          <GlobalSellerChatbot />
        </SafeBoundary>
        <SafeBoundary scope="ai-cursor">
          <AiCursorOverlay />
        </SafeBoundary>
        <MicrosoftClarity />
      </body>
    </html>
  );
}
