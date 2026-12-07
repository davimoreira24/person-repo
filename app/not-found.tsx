import Link from "next/link";
import { ErrorScreen } from "@/components/error-screen";
import { buttonStyles } from "@/components/ui/button-styles";

export default function NotFound() {
  return (
    <ErrorScreen
      sticker="404"
      title="Nada por aqui."
      description="Essa página não existe ou foi apagada. Confere o link, ou volta pro lobby."
    >
      <Link href="/players" className={buttonStyles()}>
        Ir pro lobby
      </Link>
      <Link href="/" className={buttonStyles({ variant: "outline" })}>
        Início
      </Link>
    </ErrorScreen>
  );
}
