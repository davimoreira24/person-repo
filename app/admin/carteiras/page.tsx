import { headers } from "next/headers";
import { Lock } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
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
      <section className="mx-auto flex w-full max-w-lg flex-col gap-6 px-6 pb-20 pt-12">
        <div className="flex flex-col gap-2">
          <span className="pop-eyebrow">Área restrita</span>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink">
            Carteiras
          </h1>
        </div>
        <form className="pop-card relative flex flex-col gap-4 p-6">
          <span className="pop-sticker absolute -right-3 -top-4 h-12 w-12 rotate-12 bg-pop-yellow text-pure-black">
            <Lock className="h-5 w-5" aria-hidden />
          </span>
          <label className="flex flex-col gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Token de admin (SEASON_RESET_SECRET)
            <input
              name="token"
              type="password"
              className="w-full rounded-xl border-pop border-line bg-surface px-4 py-2.5 text-sm font-medium normal-case tracking-normal text-ink transition-shadow focus:shadow-pop focus:outline-none"
            />
          </label>
          <button type="submit" className={buttonStyles({ className: "w-fit" })}>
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
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pb-20 pt-12">
      <header className="flex flex-col gap-2">
        <span className="pop-eyebrow">Admin</span>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Carteiras
        </h1>
        <p className="text-muted">
          Link privado e permanente de cada jogador. Mande pra cada um no privado; quem
          tiver o link aposta e compra no nome da pessoa.
        </p>
      </header>
      <ul className="pop-card flex flex-col overflow-hidden p-0">
        {links.map((l, i) => {
          const url = `${origin}/carteira/${l.token}`;
          return (
            <li
              key={l.playerId}
              className={`flex items-center justify-between gap-4 px-5 py-3 ${
                i > 0 ? "border-t-2 border-dashed border-line/20" : ""
              }`}
            >
              <div className="flex min-w-0 flex-col">
                <span className="font-display font-extrabold tracking-tight text-ink">
                  {l.name}
                </span>
                <span className="truncate font-mono text-xs text-muted">{url}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-ink">
                  <span
                    aria-hidden
                    className="inline-grid h-5 w-5 place-items-center rounded-full border-2 border-line bg-pop-yellow font-display text-[10px] font-extrabold leading-none text-pure-black"
                  >
                    $
                  </span>
                  {l.coins}
                </span>
                <CopyLinkButton url={url} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
