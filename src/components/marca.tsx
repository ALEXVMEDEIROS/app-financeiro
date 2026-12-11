// Logomarca do Sobra Vida (conceito B1, escolhido em 03/12/2026): um S com uma
// folha brotando da ponta. O desenho é o mesmo de src/app/icon.svg; as cores
// ficam fixas (azul-marinho e dourado da marca M&V, desde 04/12/2026) para a marca ser igual no modo claro e no escuro.

export function Simbolo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 104 104" className={className} aria-hidden="true" focusable="false">
      <rect width="104" height="104" rx="24" fill="#16213a" />
      <path
        d="M64 35 C61 25 37 24 36 39 C35 52 67 50 67 64 C67 80 38 81 34 70"
        fill="none"
        stroke="#ffffff"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path d="M64 35 C66 21 78 14 89 13 C89 26 80 35 64 35 Z" fill="#c9a46a" />
      <path d="M67 32 L84 18" stroke="#16213a" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

/** Símbolo + nome. Vai dentro do link ou do texto que já tinha "Sobra Vida". */
export function Marca({ tamanho = "size-10 sm:size-12", nomeClassName = "" }: { tamanho?: string; /** Ex.: esconder o nome no cabeçalho do computador, onde o menu precisa do espaço. */ nomeClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Simbolo className={tamanho} />
      <span className={`whitespace-nowrap text-2xl sm:text-[1.75rem] ${nomeClassName}`}>
        Sobra <span className="text-dourado-texto">Vida</span>
      </span>
    </span>
  );
}
