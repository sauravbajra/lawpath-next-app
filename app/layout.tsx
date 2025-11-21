import type { Metadata } from "next";
import "./globals.css";
import { ApolloProvider } from "@/components/ApolloProvider";

export const metadata: Metadata = {
  title: "Lawpath Next App - Postcode Search",
  description: "Secure authentication and Australia Post postcode search",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-gray-50">
        <ApolloProvider>
          {children}
        </ApolloProvider>
      </body>
    </html>
  );
}
