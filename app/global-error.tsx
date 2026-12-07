"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";
import { buttonStyles } from "@/components/ui/button-styles";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-paper font-sans text-ink">
        <ErrorScreen
          sticker="ops"
          title="O site caiu."
          description="Algo quebrou antes da página carregar. Tenta de novo em alguns segundos; se continuar, manda o código abaixo pro admin."
          code={error.digest}
        >
          <button type="button" onClick={reset} className={buttonStyles()}>
            Tentar de novo
          </button>
        </ErrorScreen>
      </body>
    </html>
  );
}
