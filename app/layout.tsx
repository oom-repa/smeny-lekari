import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { currentAccount } from "@/lib/access";
import { FeedbackButton } from "@/components/feedback";
import { SignOutButton } from "@/components/sign-out-button";
import "./globals.css";

export const metadata: Metadata = { title: "Služby lékařů" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const NAV = {
  hospital: [
    ["/nemocnice", "Moje služby"],
    ["/nemocnice/nova", "Vypsat službu"],
  ],
  doctor: [
    ["/sluzby", "Volné služby"],
    ["/moje", "Moje služby"],
  ],
  admin: [
    ["/admin", "Ke schválení"],
    ["/admin/prehled", "Měsíční přehled"],
    ["/admin/zpetna-vazba", "Zpětná vazba"],
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const account = await currentAccount();
  const role = account?.profile?.role;

  return (
    <html lang="cs">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <Link href="/" className="font-bold text-teal-700">
              Služby lékařů
            </Link>
            {role &&
              NAV[role].map(([href, label]) => (
                <Link key={href} href={href} className="text-sm text-slate-700 hover:text-slate-950">
                  {label}
                </Link>
              ))}
            <span className="ml-auto flex gap-3 text-sm">
              <Link href="/o-demu" className="text-slate-600 hover:text-slate-900">
                O tomto demu
              </Link>
              {account ? (
                <>
                  {role !== "admin" && <Link href="/profil">Profil</Link>}
                  <SignOutButton />
                </>
              ) : (
                <Link href="/auth/sign-in">Přihlásit</Link>
              )}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 pt-6 pb-20">{children}</main>
        <FeedbackButton />
      </body>
    </html>
  );
}
