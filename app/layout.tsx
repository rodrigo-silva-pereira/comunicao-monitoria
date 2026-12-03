import type { Metadata } from "next";
import "./globals.css";
import { Raleway } from "next/font/google"

const raleway = Raleway({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
})

export const metadata: Metadata = {
  title: "TeleMonitorias UFJF",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={raleway.className}>
      <body className="antialiased [font-variant-numeric:lining-nums]">
        {children}
      </body>
    </html>
  )
}