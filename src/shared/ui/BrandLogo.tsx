type Props = {
  className?: string;
};

export function BrandLogo({ className }: Props) {
  return (
    <img
      src="/aliquo-logo.png"
      alt="ALIQUO — Gestión residencial inteligente"
      className={className}
    />
  );
}
