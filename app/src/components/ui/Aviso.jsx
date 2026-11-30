import { IconAlertTriangle } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** Aviso não é botão: informa que algo pede atenção. Sempre na cor de aviso (`--warn`), com o triângulo ou escrito. */
export function IconeAviso({ className = "h-[1.125rem] w-[1.125rem]" }) {
  return <IconAlertTriangle aria-hidden className={cn("shrink-0 text-warn", className)} strokeWidth={1.75} />;
}

/** `icone`: leve o triângulo quando o selo aparece sozinho; numa linha que já começa com ele, o selo é só o texto. */
export function SeloAviso({ icone = false, className, children }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-lg bg-warn/[.12] px-2 py-0.5 text-xs font-semibold text-warn", className)}>
      {icone && <IconeAviso className="h-3.5 w-3.5" />}{children}
    </span>
  );
}
