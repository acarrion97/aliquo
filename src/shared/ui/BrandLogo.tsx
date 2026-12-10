import Image from "next/image";

type Props = {
  className?: string;
  priority?: boolean;
};

export function BrandLogo({ className, priority = false }: Props) {
  return (
    <Image
      src="/aliquo-logo.png"
      alt="ALIQUO — Gestión residencial inteligente"
      width={2172}
      height={724}
      priority={priority}
      className={className}
    />
  );
}
