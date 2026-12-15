import { useEffect, useState } from "react";
import { L, useLegacy } from "./bridge";

// Modo noturno: opção de cada utilizador (fica guardada neste aparelho, por conta).
// De dia o fundo é claro e quente, porque ao sol lê-se melhor; o modo noturno é opcional.
const chave = () => {
  const X = L();
  const id = X && X.mode === "cloud" && X.eu ? X.eu.id : (X && X.perfil) || "local";
  return "lpjcdb-tema-" + id;
};
export function temaNoite(): boolean {
  try { return localStorage.getItem(chave()) === "noite"; } catch (e) { return false; }
}
export function aplicarTema() {
  if (typeof document !== "undefined") document.documentElement.dataset.theme = temaNoite() ? "dark" : "light";
}
export function mudarTema(noite: boolean) {
  try { localStorage.setItem(chave(), noite ? "noite" : "dia"); } catch (e) { /* sem armazenamento */ }
  aplicarTema();
}
// Aplica o tema do utilizador sempre que a aplicação muda (entrada, troca de conta…).
export function TemaSync() {
  const t = useLegacy();
  useEffect(() => { aplicarTema(); }, [t]);
  return null;
}
export function ModoNoturno({ curto }: { curto?: boolean }) {
  useLegacy();
  const [, f] = useState(0);
  const on = temaNoite();
  return (
    <div className="tema-linha">
      <div>
        <strong>Modo noturno</strong>
        {curto ? null : <div className="muted" style={{ fontSize: 12.5 }}>Fundo escuro para usar à noite. De dia, o fundo claro lê-se melhor ao sol. Fica guardado para a sua conta.</div>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label="Modo noturno" className="sw" onClick={() => { mudarTema(!on); f((x) => x + 1); }} />
    </div>
  );
}
// Cartão em Definições.
export default function TemaCard() {
  return (
    <div className="card tema-card">
      <div className="ch"><h3>Aspeto</h3></div>
      <div className="cb"><ModoNoturno /></div>
    </div>
  );
}
