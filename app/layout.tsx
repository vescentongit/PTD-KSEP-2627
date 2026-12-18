import { Providers } from "@/components/Providers";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-600.css";
import "./globals.css";
import "./glass.css";
export const metadata = {
  title: "PTD KSEP ITB 2026",
  description: "Find your KaJaSEP and start getting to know the KSEP 2025 Vanguard.",
  icons: { icon: "/kompas.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
