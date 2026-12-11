import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata = {
  title: "Which Continent? — a 10-round geography game",
  description:
    "A country appears, you pick its continent. Ten rounds, one streak, 193 UN member states.",
};

export const viewport = {
  themeColor: "#080b14",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
