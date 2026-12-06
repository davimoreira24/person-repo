import { headers } from "next/headers";
import { listWalletLinks } from "@/lib/queries/wallet";
import { CopyLinkButton } from "./_components/copy-link-button";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Carteiras · Admin",
  robots: { index: false, follow: false },
};

interface AdminCarteirasPageProps {
  searchParams: { token?: string };
}

function isAuthorized(token: string | undefined): boolean {
  const secret = process.env.SEASON_RESET_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return token === secret;
}

export default async function AdminCarteirasPage({
  searchParams,
}: AdminCarteirasPageProps) {
  if (!isAuthorized(searchParams.token)) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-6 pb-20 pt-28">
        <h1 className="font-display text-3xl font-bold text-white">Carteiras</h1>
        <form className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 text-sm text-white/70">
            Token de admin (SEASON_RESET_SECRET)
            <input
              name="token"
              type="password"
              className="rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-white"
            />
          </label>
          <button
            type="submit"
            className="w-fit rounded-xl bg-accent px-4 py-2 font-semibold text-black"
          >
            Entrar
          </button>
        </form>
      </section>
    );
  }

  const host = headers().get("host") ?? "localhost:3000";
  const proto = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
  const origin = `${proto}://${host}`;
  const links = await listWalletLinks();

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pb-20 pt-28">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-bold text-white">Carteiras</h1>
        <p className="text-white/60">
          Link privado e permanente de cada jogador. Mande pra cada um no privado; quem
          tiver o link aposta e compra no nome da pessoa.
        </p>
      </header>
      <ul className="flex flex-col divide-y divide-white/5 rounded-2xl border border-white/10 bg-white/5">
        {links.map((l) => {
          const url = `${origin}/carteira/${l.token}`;
          return (
            <li key={l.playerId} className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold text-white">{l.name}</span>
                <span className="truncate text-xs text-white/40">{url}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm text-[#FFD700]">{l.coins} 🪙</span>
                <CopyLinkButton url={url} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
