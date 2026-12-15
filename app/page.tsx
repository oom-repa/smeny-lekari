import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { ensureDemoData } from "@/lib/demo-data";

const HOME = { hospital: "/nemocnice", doctor: "/sluzby", admin: "/admin" };

export default async function Home() {
  const user = await currentUser();
  if (user) await ensureDemoData(user);
  const account = await currentAccount();
  if (account) redirect(account.profile ? HOME[account.profile.role] : "/profil");

  return (
    <div className="py-10 text-center">
      <h1 className="text-3xl font-bold">Služby pro lékaře, kteří chtějí sloužit občas</h1>
      <p className="mx-auto mt-4 max-w-xl text-slate-600">
        Nemocnice vypíše službu, lékař si ji jedním klikem vezme a provozovatel ji potvrdí. Smlouvy a
        výplaty běží mimo systém.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/auth/sign-up" className="btn-primary">
          Registrace
        </Link>
        <Link href="/auth/sign-in" className="btn">
          Přihlášení
        </Link>
        <Link href="/o-demu" className="btn">
          O tomto demu
        </Link>
      </div>
    </div>
  );
}
