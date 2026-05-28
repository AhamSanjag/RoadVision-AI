import React from 'react';

export const metadata = {
  title: "Command Center Dashboard - RoadGuard AI",
  description: "AI-powered dynamic road hazard analysis and suspension planning infrastructure",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Tailwind Engine */}
        <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
        
        {/* Material Symbols Fonts */}
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Geist:wght@500;600&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet" />
        
        {/* VANILLA LEAFLET CDN UTILITIES (No Tokens or Credit Cards Required) */}
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      </head>
      <body className="bg-[#031427] text-[#d3e4fe] antialiased">
        {children}
      </body>
    </html>
  );
}