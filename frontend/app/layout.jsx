import "./globals.css";
import { AuthProvider } from "../contexts/AuthContext";

export const metadata = {
  title: "ToshaCity Butchery | Management System",
  description:
    "ToshaCity Butchery Management System — Manage stock, sales, and daily operations for your butchery business.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icon.svg",
  },
  openGraph: {
    title: "ToshaCity Butchery | Management System",
    description:
      "Manage your butchery operations efficiently. Track stock, sales, wastage, and generate comprehensive reports.",
    url: "https://tosha.mangoseasonlabs.co.ke",
    siteName: "ToshaCity Butchery",
    type: "website",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "ToshaCity Butchery Management System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ToshaCity Butchery | Management System",
    description:
      "Manage your butchery operations efficiently. Track stock, sales, wastage, and generate comprehensive reports.",
    images: ["/images/og-image.png"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Loaded in the browser — avoids Docker build needing Google Fonts network access */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
