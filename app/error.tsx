"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorScreen } from "@/components/error-screen";
import { buttonStyles } from "@/components/ui/button-styles";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      sticker="ops"
      title="Essa tela caiu."
      description="Pode ser o banco cochilando ou um bug nosso. Tenta de novo; se continuar, manda o código abaixo pro admin."
      code={error.digest}
    >
      <button type="button" onClick={reset} className={buttonStyles()}>
        Tentar de novo
      </button>
      <Link href="/" className={buttonStyles({ variant: "outline" })}>
        Voltar pro início
      </Link>
    </ErrorScreen>
  );
}
