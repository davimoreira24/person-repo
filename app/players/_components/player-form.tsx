"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createPlayerAction } from "@/app/actions/player-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  name: z
    .string()
    .min(2, "Informe pelo menos 2 caracteres")
    .max(60, "Máximo de 60 caracteres"),
  riotId: z
    .string()
    .min(5, "Informe o Riot ID")
    .refine((v) => v.includes("#"), "Use o formato Nome#TAG"),
  score: z.coerce.number().min(0, "Use valores positivos"),
  photo: z
    .custom<FileList | undefined>((value) => {
      if (value === undefined || value === null) {
        return true;
      }
      if (typeof FileList === "undefined") {
        return true;
      }
      return value instanceof FileList;
    }, "Arquivo inválido")
    .optional(),
});

type FormValues = z.infer<typeof schema>;

interface PlayerFormProps {
  layout?: "card" | "modal";
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function PlayerForm({
  layout = "card",
  onSuccess,
  onCancel,
}: PlayerFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    handleSubmit,
    register,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      riotId: "",
      score: 0,
    },
  });

  const photoWatch = watch("photo");
  const previewUrl = useMemo(() => {
    if (
      !photoWatch ||
      !(photoWatch instanceof FileList) ||
      photoWatch.length === 0
    ) {
      return null;
    }
    return URL.createObjectURL(photoWatch[0]);
  }, [photoWatch]);

  useEffect(
    () => () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl],
  );

  const onSubmit = (data: FormValues) => {
    setError(null);
    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("riotId", data.riotId.trim());
    formData.append("score", String(data.score ?? 0));
    if (data.photo instanceof FileList && data.photo[0]) {
      formData.append("photo", data.photo[0]);
    }

    startTransition(async () => {
      try {
        const result = await createPlayerAction(formData);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        reset();
        router.refresh();
        onSuccess?.();
      } catch {
        setError(
          "Erro ao criar jogador. Confira RIOT_API_KEY e o SQL supabase-riot-players.sql.",
        );
      }
    });
  };

  const containerClass =
    layout === "card"
      ? "pop-card sticky top-8 flex flex-col gap-6 p-6"
      : "flex flex-col gap-6";

  return (
    <div className={containerClass}>
      <header className="flex flex-col items-start gap-2">
        <span className="pop-chip -rotate-2 bg-tint-yellow">
          <span className="h-2 w-2 rounded-full bg-primary" />
          Novo jogador
        </span>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Bota mais um cria na próxima
        </h2>
        <p className="text-sm text-muted">
          Nome na Person + Riot ID (Nome#TAG). Buscamos elo e champs na API da
          Riot na hora do cadastro.
        </p>
      </header>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nome na Person</Label>
          <Input id="name" placeholder="Player G4nk" {...register("name")} />
          {errors.name && (
            <span className="text-xs font-bold text-pop-red">
              {errors.name.message}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="riotId">Riot ID</Label>
          <Input
            id="riotId"
            placeholder="SeuNome#BR1"
            autoComplete="off"
            {...register("riotId")}
          />
          <span className="text-xs text-muted">
            Formato oficial: game name + tag (ex.: Hide on bush#KR1). Região
            padrão: BR.
          </span>
          {errors.riotId && (
            <span className="text-xs font-bold text-pop-red">
              {errors.riotId.message}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="score">Pontuação inicial (PDL)</Label>
          <Input
            id="score"
            type="number"
            min={0}
            className="font-mono tabular-nums"
            {...register("score", { valueAsNumber: true })}
          />
          {errors.score && (
            <span className="text-xs font-bold text-pop-red">
              {errors.score.message}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="photo">Foto</Label>
          <Input
            id="photo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="file:mr-3 file:rounded-lg file:border-2 file:border-line file:bg-tint-peach file:px-3 file:py-1 file:text-xs file:font-bold file:text-ink"
            {...register("photo")}
          />
          <span className="text-xs text-muted">
            Use imagens quadradas. Armazenamos no Supabase Storage.
          </span>
          {previewUrl && (
            <div className="relative mt-2 h-32 w-full overflow-hidden rounded-pop border-pop border-line shadow-pop-sm">
              <Image
                src={previewUrl}
                alt="Pré-visualização da foto"
                fill
                className="object-cover"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border-pop border-line bg-tint-red px-4 py-3 text-xs font-medium text-ink shadow-pop-sm">
            {error}
          </div>
        )}

        {onCancel ? (
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Buscando na Riot..." : "Salvar jogador"}
            </Button>
          </div>
        ) : (
          <Button type="submit" disabled={isPending}>
            {isPending ? "Buscando na Riot..." : "Salvar jogador"}
          </Button>
        )}
      </form>
    </div>
  );
}
