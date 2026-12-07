import { notFound } from "next/navigation";
import { getPlayerSeasonWrapped } from "@/lib/queries/season-wrapped";
import { WrappedSlides } from "./_components/wrapped-slides";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface RetrospectivaPageProps {
  params: { seasonId: string; playerId: string };
}

export async function generateMetadata({ params }: RetrospectivaPageProps) {
  const wrapped = await getPlayerSeasonWrapped(
    Number(params.playerId),
    Number(params.seasonId),
  );
  return {
    title: wrapped
      ? `Retrospectiva ${wrapped.season.name} · ${wrapped.player.name}`
      : "Retrospectiva",
  };
}

export default async function RetrospectivaPage({ params }: RetrospectivaPageProps) {
  const playerId = Number(params.playerId);
  const seasonId = Number(params.seasonId);
  if (!Number.isInteger(playerId) || !Number.isInteger(seasonId)) notFound();

  const wrapped = await getPlayerSeasonWrapped(playerId, seasonId);
  if (!wrapped) notFound();

  return <WrappedSlides data={wrapped} />;
}
