import { notFound } from "next/navigation";
import { resolveWalletIdentity } from "@/lib/coins/identity";
import { getWalletView } from "@/lib/queries/wallet";
import { fetchChampionCatalog } from "@/lib/lol/meraki-champions";
import { WalletClient, type BanChampionOption } from "./_components/wallet-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Carteira · Person Coins",
  robots: { index: false, follow: false },
};

interface CarteiraPageProps {
  params: { token: string };
}

export default async function CarteiraPage({ params }: CarteiraPageProps) {
  const identity = await resolveWalletIdentity(params.token);
  if (!identity) notFound();

  const wallet = await getWalletView(identity.playerId);
  if (!wallet) notFound();

  let banOptions: BanChampionOption[] = [];
  const active = wallet.activeMatch;
  if (active?.preMatchOpen && !active.championsRandom) {
    const catalog = await fetchChampionCatalog();
    banOptions = Object.values(catalog)
      .map((c) => ({ key: c.key, name: c.name, icon: c.icon }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 pb-20 pt-12">
      <WalletClient token={params.token} wallet={wallet} banOptions={banOptions} />
    </section>
  );
}
