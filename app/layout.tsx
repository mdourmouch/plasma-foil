import "./globals.css";

export const metadata = { title: "Plasma Foil", description: "Holographic plasma badge effect" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
