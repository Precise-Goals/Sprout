"use client";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { useAuth } from "@hooks/useAuth";
import Tile, { Skeleton } from "@components/ui/Tile";
import Botanical from "@components/ui/Botanical";

/** Renders children only for signed-in users; otherwise a clear next step. */
export default function AuthGate({
  children,
  what,
}: {
  children: React.ReactNode;
  what: string;
}) {
  const { isAuthenticated, hydrating } = useAuth();

  if (hydrating) {
    return (
      <div className="bento pt-2" aria-busy="true">
        <Tile className="sm:col-span-6 lg:col-span-12 min-h-[160px]">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="mt-4 h-5 w-1/3" />
        </Tile>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="bento pt-2">
        <Tile tone="moss" leaf className="sm:col-span-6 lg:col-span-12 min-h-[320px] flex flex-col justify-end">
          <Botanical variant="monstera" size={380} className="-right-16 -top-16 text-sprout !opacity-20" />
          <h1 className="display max-w-[16ch] text-5xl lg:text-7xl">
            Sign in to see <em>{what}</em>
          </h1>
          <p className="muted mt-4 max-w-[48ch]">
            Your farm&apos;s location and history stay tied to your account. The demo farm works too.
          </p>
          <Link href="/#sign-in" className="btn btn--sprout mt-6 self-start">
            <LogIn size={16} strokeWidth={2} aria-hidden />
            Sign in
          </Link>
        </Tile>
      </div>
    );
  }

  return <>{children}</>;
}
