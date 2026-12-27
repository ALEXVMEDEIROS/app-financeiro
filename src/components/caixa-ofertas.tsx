/** Caixa opcional (sempre começa desmarcada): autoriza receber novidades e ofertas por e-mail. */
export function CaixaOfertas({ marcada = false }: { marcada?: boolean }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" name="ofertas" value="sim" defaultChecked={marcada} className="mt-0.5 size-5 shrink-0 accent-accent" />
      <span>
        Quero receber novidades e ofertas do Sobra Vida por e-mail.{" "}
        <span className="text-muted">Opcional: você pode desligar quando quiser, em Configurações.</span>
      </span>
    </label>
  );
}
