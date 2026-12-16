import { useEffect, useState } from "react";
import { L, useLegacy, cx } from "./bridge";

// Uso da IA da empresa, por mês: quantos pedidos, a quota do plano e os avisos aos 80 % e aos 100 %.
export const IA_TIPOS: Record<string, string> = {
  ler_fatura: "Ler faturas", ler_despesa: "Ler despesas", orcamento_fornecedor: "Ler orçamentos de fornecedores", traduzir: "Traduções",
  proposta_honorarios: "Propostas de honorários", memoria_descritiva: "Memórias descritivas", ler_desenhos: "Ler peças desenhadas",
  proposta_cliente: "Propostas ao cliente", comparar_orcamentos: "Comparar orçamentos", legenda_foto: "Legendas de fotografias",
  resumir_conversa: "Resumos de conversas", pedido: "Outros pedidos",
};
// Estado deste mês (contas reais: base de dados; local: este browser).
export function useIaEstado() {
  const t = useLegacy();
  const X = L();
  const [st, setSt] = useState<any>(null);
  const cloud = X && X.mode === "cloud" && X.sb && X.empId && !(X.membro && X.membro.convidado);
  const ultimo = X && X.iaEstadoAtual;
  useEffect(() => {
    if (!X) return;
    if (cloud) X.sb.rpc("ia_uso_mes", { p_empresa: X.empId }).then((r: any) => { if (!r.error) setSt(r.data); });
    else {
      const o = X.iaLocal();
      // Modo de demonstração: um exemplo de 80 pedidos numa quota de 100, mais o que se usar neste browser.
      // É a única fonte: o painel Hoje e as Definições leem os dois daqui.
      if (X.DEMO) {
        const ex: Record<string, number> = { ler_fatura: 34, ler_despesa: 20, legenda_foto: 14, traduzir: 12 };
        const tipos: Record<string, number> = { ...ex };
        Object.entries(o.tipos || {}).forEach(([k, n]) => { tipos[k] = (tipos[k] || 0) + Number(n); });
        const usados = 80 + Number(o.usados || 0), quota = 100, pct = Math.min(100, (usados / quota) * 100);
        setSt({ mes: o.mes, usados, quota, pct, aviso: pct >= 100 ? "100" : pct >= 80 ? "80" : null, tipos, exemplo: true });
      } else setSt({ mes: o.mes, usados: o.usados, quota: null, pct: null, aviso: null, tipos: o.tipos });
    }
  }, [cloud, ultimo, X && X.empId, cloud ? 0 : t]); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
}
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesTxt = (m: string) => MESES[Number(m.slice(5, 7)) - 1] + " de " + m.slice(0, 4);

export default function IaUso() {
  useLegacy();
  const X = L();
  const st = useIaEstado();
  const [hist, setHist] = useState<any[] | null>(null);
  const cloud = X.mode === "cloud" && X.sb && X.empId;
  useEffect(() => {
    if (cloud) X.sb.rpc("ia_uso_meses", { p_empresa: X.empId }).then((r: any) => { if (!r.error) setHist(r.data || []); });
  }, [cloud, st && st.usados]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!st) return null;
  const pct = st.quota ? Math.min(100, (st.usados / st.quota) * 100) : 0;
  const linhas: { mes: string; total: number; tipos: [string, number][] }[] = [];
  if (cloud && hist) {
    hist.forEach((h: any) => {
      let l = linhas.find((x) => x.mes === h.mes);
      if (!l) { l = { mes: h.mes, total: 0, tipos: [] }; linhas.push(l); }
      l.total += Number(h.pedidos); l.tipos.push([h.tipo, Number(h.pedidos)]);
    });
  } else if (!cloud && st.usados) linhas.push({ mes: st.mes, total: st.usados, tipos: Object.entries(st.tipos || {}) as [string, number][] });
  return (
    <div className="card ia-uso">
      <div className="ch"><h3>Uso da IA</h3>{st.aviso ? <span className="pill warn">{st.aviso === "100" ? "Quota esgotada" : "80 % da quota"}</span> : null}</div>
      <div className="cb">
        <div className="ia-num"><strong data-k="ia-usados">{st.usados}</strong>{st.quota ? <> de <strong>{st.quota}</strong></> : null} pedidos em {mesTxt(st.mes)}</div>
        {st.quota ? <div className="bar ia-bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Uso da quota de IA"><i className={cx(st.aviso && "alerta")} style={{ width: pct + "%" }} /></div> : null}
        <p className="muted" style={{ fontSize: 12.5 }}>
          {!cloud ? (st.exemplo ? "Modo de demonstração: 80 pedidos de exemplo mais os que fizer neste browser. " : "Nesta versão de demonstração conta só neste browser. ") : ""}
          {st.quota
            ? st.aviso === "100"
              ? st.ao_esgotar === "continuar" ? "A quota do mês acabou; os próximos pedidos contam como uso extra." : "A quota do mês acabou: a IA volta no início do próximo mês. Para mais pedidos, fale com a LPJ Sports."
              : `Aviso aos 80 % (${Math.ceil(st.quota * 0.8)} pedidos) e aos 100 %. A contagem recomeça no dia 1 de cada mês.`
            : "A quota de utilização do seu plano ainda está por definir: a app conta os pedidos, mas não os limita."}
        </p>
        {linhas.length ? (
          <div className="tw"><table className="ia-tab">
            <thead><tr><th>Mês</th><th>Para quê</th><th className="r">Pedidos</th></tr></thead>
            <tbody>{linhas.map((l) => (
              <tr key={l.mes}><td>{mesTxt(l.mes)}</td><td className="muted" style={{ fontSize: 12.5 }}>{l.tipos.map(([k, n]) => (IA_TIPOS[k] || k) + " " + n).join(" · ")}</td><td className="r">{l.total}</td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted" style={{ margin: 0 }}>Ainda sem pedidos de IA.</p>}
      </div>
    </div>
  );
}
