import { MENU_OBRA, TrocarObra, menuObra, novoMenu, podeGerirObra, tabObra, useMovel } from "./Construtor";
import { ObraMovel, emCompleto, pedirCompleto, sairCompleto } from "./Movel";
import { contarUsoObra } from "./filtro";
import { useLayoutEffect, useRef, useState } from "react";
import { convidado, L, useLegacy, cx } from "./bridge";
import Conversa from "./Conversa";
import { T as TC } from "./AreaCliente";
import { Pill, Kpi, Empty, NoAccess } from "./Ui";
import Orcamento from "./Orcamento";
import Autos from "./Autos";
import Pagamentos from "./Pagamentos";
import Pessoas from "./Pessoas";
import TrabalhosMais from "./TrabalhosMais";
import Custos from "./Custos";
import Tesouraria from "./Tesouraria";
import AreaCliente from "./AreaCliente";
import { EquipObra } from "./Equipamentos";
import { Compras, Contacto, Cronograma, Garantia, ProjetoLic, PropostaEstado, Subempreitadas } from "./ObraFases";

// Ficha da obra: cabeçalho, indicadores e as partes da obra (o menu é o da obra, em Construtor.tsx: MENU_OBRA).
const NOME_TAB: Record<string, string> = { dados: "Resumo" };
MENU_OBRA.forEach(([, its]) => its.forEach((i) => { if (i.tipo === "tab") NOME_TAB[i.k] = i.nome; }));
const LEGACY_TAB: Record<string, string> = {
  orcamento: "tabOrc", autos: "tabAutos", pagamentos: "tabPag", tma: "tabTma", custos: "tabCustos", tesouraria: "tabTes", cliente: "tabCli",
};

// Conteúdo antigo dentro da ficha: mantém o foco e o cursor quando o conteúdo é redesenhado.
function LegacyHtml({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const a = typeof document !== "undefined" ? (document.activeElement as HTMLInputElement | null) : null;
  const fid = a && a.id && ref.current && ref.current.contains(a) ? a.id : "";
  useLayoutEffect(() => {
    if (!fid) return;
    const el = document.getElementById(fid) as HTMLInputElement | null;
    if (el && el !== document.activeElement) {
      el.focus();
      try { const n = el.value.length; el.setSelectionRange(n, n); } catch (e) { /* nem todos os campos têm cursor */ }
    }
  });
  return <div ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Dados({ X, ob }: { X: any; ob: any }) {
  const cli = X.S.clientes[ob.clienteId];
  const v = (x: any) => (X.blank(x) ? "—" : String(x));
  const linhas: [string, any][] = [
    ["Código", ob.codigo],
    ["Dono de obra", cli && cli.nome],
    ["Referência do contrato", ob.refContrato],
    ["Morada", [ob.morada, ob.cp, ob.localidade, ob.distrito].filter(Boolean).join(", ")],
    ["Data da proposta", X.fdate(ob.dataProposta)],
    ["Início", X.fdate(ob.inicio)],
    ["Conclusão prevista", X.fdate(ob.conclusao)],
    ["Prazo", ob.inicio && ob.conclusao ? X.diffDays(ob.inicio, ob.conclusao) + " dias" : ""],
    ["Retenção", X.blank(ob.retencao) ? "" : X.nf(ob.retencao, 1) + " %"],
    ["IVA nos autos", X.blank(ob.ivaAutos) ? "" : X.nf(ob.ivaAutos, 0) + " %"],
    ["Penalização por dia", X.blank(ob.penalizacao) ? "" : X.eur(ob.penalizacao)],
    ["Garantia", X.blank(ob.garantia) ? "" : ob.garantia + " meses"],
    ["Diretor de obra", ob.diretor],
    ["Encarregado", ob.encarregado],
  ];
  return (
    <div className="card">
      <div className="cb">
        <div className="dl">{linhas.map(([l, x]) => <div key={l}><span>{l}</span>{v(x)}</div>)}</div>
        {ob.descricao ? <p>{ob.descricao}</p> : null}
      </div>
      {podeGerirObra(X) ? (
        <div className="mf">
          <button type="button" className="btn" data-act="editObra" data-id={ob.id}>Editar dados</button>
          <button type="button" className="btn" data-act="arquivar" data-id={ob.id}>{ob.arquivada ? "Retirar do arquivo" : "Arquivar obra"}</button>
        </div>
      ) : null}
    </div>
  );
}

// Mensagens da obra (18/12/2026): lê-se e responde-se aqui mesmo, sem ir à Área do cliente.
function Mensagens({ X, ob }: { X: any; ob: any }) {
  const [canal, setCanal] = useState<"cliente" | "interno">(X.ui.mCanal === "interno" ? "interno" : "cliente");
  const muda = (c: "cliente" | "interno") => { X.ui.mCanal = c; setCanal(c); };
  return (
    <div className="card area-cli of-msgs">
      <div className="cb">
        <div className="chips" role="group" aria-label="Conversa">
          <button type="button" className={cx("chip", canal === "cliente" && "on")} aria-pressed={canal === "cliente"} onClick={() => muda("cliente")}>Conversa com o cliente</button>
          <button type="button" className={cx("chip", canal === "interno" && "on")} aria-pressed={canal === "interno"} onClick={() => muda("interno")}>Conversa interna da equipa</button>
        </div>
        <Conversa key={canal} X={X} ob={ob} lado="equipa" canal={canal} T={TC} ed={X.podeCol && X.podeCol("mensagens", true) !== null ? !!X.podeCol("mensagens", true) : X.can("obras", 2)} />
      </div>
    </div>
  );
}

if (typeof window !== "undefined") (window as any).LPJ_MENU_OBRA = true;
let contado = "";
export default function ObraFicha() {
  useLegacy();
  const movel = useMovel();
  const X = L();
  const id: string = String(X.route || "").slice(5);
  const ob = X.S.obras[id];
  if (!X.can("obras")) return <NoAccess X={X} />;
  if (!ob)
    return (
      <div className="wrap">
        <Empty t="Obra não encontrada" p="Esta obra já não existe ou o endereço está errado."><a className="btn" href="#obras">Ver obras</a></Empty>
      </div>
    );
  const c = X.obraCalc(ob);
  const cli = X.S.clientes[ob.clienteId];
  const fin = X.can("custos") && !convidado(X);
  // As partes da ficha que esta pessoa pode abrir (as mesmas do menu da obra), com o Resumo primeiro.
  const tabs: [string, string][] = [["dados", "Resumo"] as [string, string]].concat(menuObra(X, ob).flatMap(([, its]) => its.filter((i) => i.tipo === "tab").map((i) => [i.k, i.nome] as [string, string])));
  // Quem tem o menu novo abre no Resumo; os outros perfis abrem como antes, na primeira parte que têm.
  let tab: string = X.ui.tab[id] || (novoMenu(X) ? "dados" : (tabs[1] || tabs[0])[0]);
  if (!tabs.some((t) => t[0] === tab)) tab = tabObra(X, ob);
  const pj = X.projDaObra(ob);
  const prazo: [string, string, string] =
    c.diasRestantes == null ? ["—", "sem data de conclusão", ""]
      : c.atrasada ? [c.diasAtraso + " dias", "de atraso", "bad"]
        : [Math.max(c.diasRestantes, 0) + " dias", "até " + X.fdate(ob.conclusao), ""];
  const alertaDesvio = X.num(X.cfg().alertaDesvio), alertaMargem = X.num(X.cfg().alertaMargem);
  const mudarEstado = (v: string) => { X.put("obras", ob.id, { ...ob, estado: v }); X.render(); };
  if (contado !== ob.id) { contado = ob.id; contarUsoObra(ob.id); }
  if ((movel || X.perfil === "encarregado") && novoMenu(X) && !emCompleto(X)) return <ObraMovel X={X} ob={ob} completa={() => pedirCompleto(X)} />;
  return (
    <div className="wrap obra-ficha">
      {movel && novoMenu(X) ? <button type="button" className="mv-ligacao of-volta" onClick={() => sairCompleto(X)}>‹ Menu da obra</button> : null}
      <div>
        <a href="#obras">← Obras</a>
        <TrocarObra X={X} ob={ob} className="of-trocar" />
        {pj && X.can("proj") ? <> · projeto: <a href={`#projeto-${pj.id}`}>{pj.nome}</a></> : null}
      </div>
      <div className="phead">
        <div>
          <div className="eyebrow">{ob.codigo} · {cli ? cli.nome : ob.clienteId || X.participante ? "Dono de obra: nome não disponível para este perfil" : "Sem cliente associado"}</div>
          <h1><span className="dot" style={{ background: ob.cor || X.CORES[0], width: 14, height: 14 }} />{ob.designacao}</h1>
        </div>
        <div className="actions">
          {fin ? <button type="button" className="btn" data-act="exportObra" data-id={id}>Exportar</button> : null}
          {podeGerirObra(X) ? (
            <>
              <select id="ob-estado" aria-label="Estado da obra" style={{ width: "auto" }} value={ob.estado} onChange={(e) => mudarEstado(e.target.value)}>
                {(Object.entries(X.ESTADOS) as [string, string][]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <button type="button" className="btn" data-act="editObra" data-id={id}>Editar dados</button>
            </>
          ) : <Pill t={X.ESTADOS[ob.estado]} cls={X.ECLS[ob.estado] || ""} />}
        </div>
      </div>
      <div className="kpis">
        {X.can("orc") || fin ? (
          <>
            <Kpi l="Adjudicado" v={X.eur(c.adjud)} s={X.eur(c.porExecutar) + " por executar"} cls="hl" />
            <Kpi l="Certificado" v={X.eur(c.certificado)} s={X.nf(c.avanco, 0) + " % de avanço financeiro"} />
          </>
        ) : <Kpi l="Avanço" v={X.nf(c.avanco, 0) + " %"} s="financeiro" />}
        {fin ? (
          <>
            <Kpi l="Custo real" v={X.eur(c.custoReal)}
              s={c.custoPrevExec > 0 ? (c.desvio >= 0 ? "+" : "") + X.nf(c.desvioPct, 1) + " % face ao previsto para o executado" : "ainda sem trabalho certificado"}
              cls={c.desvioPct > alertaDesvio ? "bad" : ""} />
            <Kpi l="Margem projetada" v={X.nf(c.margemProj, 1) + " %"} s={"orçamentada: " + X.nf(c.margemOrc, 1) + " %"}
              cls={c.custoReal > 0 && c.margemProj < alertaMargem ? "warn" : "ok"} />
          </>
        ) : null}
        <Kpi l="Prazo" v={prazo[0]} s={prazo[1]} cls={prazo[2]} />
      </div>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t[0]} type="button" role="tab" aria-selected={t[0] === tab} className={cx("tab", t[0] === tab && "on")} data-act="tab" data-id={id} data-t={t[0]}>{t[1]}</button>
        ))}
      </div>
      <h2 className="of-sec">{NOME_TAB[tab] || ""}</h2>
      {tab === "dados" || tab === "orcamento" ? <PropostaEstado X={X} ob={ob} /> : null}
      {tab === "dados" ? <Dados X={X} ob={ob} /> : tab === "mensagens" ? <Mensagens X={X} ob={ob} />
        : tab === "contacto" ? <Contacto X={X} ob={ob} /> : tab === "projeto" ? <ProjetoLic X={X} ob={ob} /> : tab === "cronograma" ? <Cronograma X={X} ob={ob} />
        : tab === "compras" ? <Compras X={X} ob={ob} /> : tab === "subempreitadas" ? <Subempreitadas X={X} ob={ob} /> : tab === "garantia" ? <Garantia X={X} ob={ob} /> : tab === "orcamento" ? <Orcamento X={X} ob={ob} /> : tab === "autos" ? <Autos X={X} ob={ob} /> : tab === "pagamentos" ? <Pagamentos X={X} ob={ob} /> : tab === "tma" ? <TrabalhosMais X={X} ob={ob} /> : tab === "custos" ? <Custos X={X} ob={ob} /> : tab === "tesouraria" ? <Tesouraria X={X} ob={ob} /> : tab === "cliente" ? <AreaCliente X={X} ob={ob} /> : tab === "pessoas" ? <Pessoas refId={ob.id} /> : tab === "equipamento" ? <EquipObra X={X} ob={ob} /> : <LegacyHtml html={X[LEGACY_TAB[tab]](ob, c)} />}
    </div>
  );
}
