import { Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter"
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali"
});

export const metadata = {
  title: "NoorWave — Live Global Tasbih Map",
  description: "Silent global tasbih map with zero chat and zero accounts."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${notoBengali.variable}`}>
      <body className="min-h-screen bg-[#04110e] text-[#eef6f3] antialiased">
        {children}
      </body>
    </html>
  );
}
