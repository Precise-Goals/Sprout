"use client";
import Navbar from "@components/Navbar";
import { AuthProvider } from "@/contexts/AuthContext";
import { FarmProvider } from "@/contexts/FarmContext";
import { PolygonProvider } from "@/contexts/PolygonContext";

export default function ClientRoot({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <FarmProvider>
        <PolygonProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-cream"
          >
            Skip to content
          </a>
          <Navbar />
          <main id="main" className="shell">
            {children}
          </main>
        </PolygonProvider>
      </FarmProvider>
    </AuthProvider>
  );
}
