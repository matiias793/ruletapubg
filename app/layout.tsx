import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ruleta PUBG — Rotación de Squad",
  description: "Ruleta para rotar el team de PUBG. Solo 4 pueden jugar.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
