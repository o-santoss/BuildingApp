import { useEffect, useState } from "react";
import { cx } from "./bridge";
import { Empty, Kpi, Pill } from "./Ui";

// Partes da obra acrescentadas a 18/12/2026, pela ordem do caminho da obra:
// primeiro contacto → projeto e licenciamento → cronograma → compras → subempreitadas → garantia.
// Tudo o que tem valores fica em coleções que a base de dados já protege (custos) ou numa coleção nova
// com migração própria (cotacoes). O encarregado nunca vê valores.

const dl = (linhas: [string, any][]) => (
  <div className="dl">{linhas.map(([l, v]) => <div key={l}><span>{l}</span>{v == null || v === "" ? "—" : v}</div>)}</div>
);
const dias = (X: any, d: string) => (d ? X.diffDays(X.today(), d) : null);

// ---------- Primeiro contacto ----------
const ORIGENS = ["Recomendação", "Site", "Redes sociais", "Telefone ou email", "Arquiteto ou gabinete", "Cliente antigo", "Outra"];
export function Contacto({ X, ob }: { X: any; ob: any }) {
  const ed = X.can("obras", 2);
  const editar = () => X.openForm({
    title: "Primeiro contacto", values: { contactoData: ob.contactoData || ob.dataProposta || X.today(), contactoOrigem: ob.contactoOrigem || "", contactoPedido: ob.contactoPedido || "", visitaData: ob.visitaData || "", visitaNotas: ob.visitaNotas || "", seguimentoData: ob.seguimentoData || "", seguimentoNota: ob.seguimentoNota || "" },
    fields: [
      { t: "head", l: "Pedido" }, { k: "contactoData", l: "Data do contacto", t: "date" }, { k: "contactoOrigem", l: "Como chegou até nós", t: "select", o: [["", "— Escolha —"]].concat(ORIGENS.map((o) => [o, o])) },
      { k: "contactoPedido", l: "O que o cliente pediu", t: "textarea", full: 1 },
      { t: "head", l: "Visita ao local" }, { k: "visitaData", l: "Data da visita", t: "date" }, { k: "visitaNotas", l: "Notas da visita", t: "textarea", full: 1 },
      { t: "head", l: "Seguimento" }, { k: "seguimentoData", l: "Voltar a falar em", t: "date", hint: "Aparece aqui em destaque quando a data chegar." }, { k: "seguimentoNota", l: "O que ficou combinado", t: "textarea", full: 1 },
    ],
    onSave: (v: any) => { X.put("obras", ob.id, { ...X.S.obras[ob.id], ...v }); X.render(); },
  });
  const falta = dias(X, ob.seguimentoData);
  const temOrc = X.list("orcamentos").some((o: any) => o.obraId === ob.id);
  return (
    <div className="card">
      <div className="ch"><h3>Primeiro contacto</h3>{ed ? <button type="button" className="btn sm" onClick={editar}>Editar</button> : null}</div>
      <div className="cb">
        {ob.seguimentoData && falta != null && falta <= 0 && ["contacto", "proposta"].includes(ob.estado) ? <div className="note">Está na altura de voltar a falar com o cliente{ob.seguimentoNota ? ": " + ob.seguimentoNota : "."}</div> : null}
        {dl([["Data do contacto", X.fdate(ob.contactoData)], ["Origem", ob.contactoOrigem], ["Pedido do cliente", ob.contactoPedido], ["Visita ao local", X.fdate(ob.visitaData)], ["Notas da visita", ob.visitaNotas], ["Voltar a falar em", X.fdate(ob.seguimentoData)], ["Combinado", ob.seguimentoNota]])}
        {ob.estado === "contacto" && ed ? (
          <p className="muted" style={{ marginTop: 12 }}>Esta obra está em fase de contacto. {temOrc ? "Já tem orçamento: " : "Quando fizer o orçamento, "}passe o estado para «Proposta» no topo da ficha.</p>
        ) : null}
      </div>
    </div>
  );
}

// ---------- Proposta: envio ao dono de obra e aceitação na área dele ----------
export function decisaoProposta(X: any, ob: any) {
  return X.list("aprovacoes").filter((a: any) => a.obraId === ob.id && a.tipo === "proposta").sort((a: any, b: any) => String(b.em).localeCompare(String(a.em)))[0] || null;
}
export function PropostaEstado({ X, ob }: { X: any; ob: any }) {
  if (!["contacto", "proposta"].includes(ob.estado) && !ob.propostaEnviada) return null;
  const ed = X.can("obras", 2) && X.can("orc");
  const orcs = X.list("orcamentos").filter((o: any) => o.obraId === ob.id);
  const d = decisaoProposta(X, ob);
  if (!ed && !d) return null;
  const ultimo = orcs[orcs.length - 1];
  const vz = ultimo && X.orcVazios ? X.orcVazios(ultimo) : "";
  const enviar = () => (vz ? X.askConfirm(vz + " Quer mesmo enviar a proposta assim?", "Continuar", abrirEnvio) : abrirEnvio());
  const abrirEnvio = () => X.openForm({
    title: "Enviar a proposta ao dono de obra", saveLabel: "Enviar", intro: "O dono de obra passa a ver, na área dele, o valor total da proposta e pode aceitá-la ou pedir alterações. Não vê os custos nem as margens.",
    values: { propostaValor: ob.propostaValor || (ultimo ? X.round2(X.orcTotais(ultimo).venda) : ""), propostaValidade: ob.propostaValidade || "" },
    fields: [{ k: "propostaValor", l: "Valor total da proposta, sem IVA (€)", t: "number", req: 1 }, { k: "propostaValidade", l: "Válida até", t: "date" }],
    onSave: (v: any) => { X.put("obras", ob.id, { ...X.S.obras[ob.id], ...v, propostaEnviada: X.today(), estado: ob.estado === "contacto" ? "proposta" : ob.estado }); X.toast("Proposta enviada ao dono de obra."); X.render(); },
  });
  return (
    <div className="card">
      <div className="ch"><h3>Proposta ao dono de obra</h3>{ed && orcs.length && ["contacto", "proposta"].includes(ob.estado) ? <button type="button" className="btn sm" onClick={enviar}>{ob.propostaEnviada ? "Enviar de novo" : "Enviar ao dono de obra"}</button> : null}</div>
      <div className="cb">
        {!orcs.length ? <span className="muted">Faça primeiro o orçamento, em «Orçamento».</span>
          : !ob.propostaEnviada ? <span className="muted">A proposta ainda não foi enviada ao dono de obra.</span>
            : dl([["Enviada em", X.fdate(ob.propostaEnviada)], ["Valor sem IVA", X.can("orc") ? X.eur(X.num(ob.propostaValor)) : "—"], ["Válida até", X.fdate(ob.propostaValidade)],
              ["Resposta do dono de obra", d ? <Pill t={d.decisao === "aprovado" ? "Aceite em " + X.fdate(String(d.em).slice(0, 10)) : "Pediu alterações em " + X.fdate(String(d.em).slice(0, 10))} cls={d.decisao === "aprovado" ? "ok" : "warn"} /> : "À espera de resposta"],
              ...(d && d.motivo ? [["Motivo", d.motivo] as [string, any]] : [])])}
        {d && d.decisao === "aprovado" && ob.estado === "proposta" ? <p className="muted" style={{ marginTop: 12 }}>O dono de obra aceitou. Aprove o orçamento em «Orçamento» para a obra passar a «Adjudicada».</p> : null}
      </div>
    </div>
  );
}

// O dono de obra vê o valor total e responde (aceita ou pede alterações). Fica registado como prova.
export const propostaPorResponder = (X: any, ob: any) => !!ob.propostaEnviada && ["contacto", "proposta"].includes(ob.estado) && !decisaoProposta(X, ob);
export function PropostaDono({ X, ob, lang }: { X: any; ob: any; lang?: string }) {
  if (!ob.propostaEnviada || !["contacto", "proposta"].includes(ob.estado)) return null;
  const en = lang === "en", d = decisaoProposta(X, ob), valor = X.num(ob.propostaValor);
  const gravar = (ok: boolean, motivo?: string) => {
    const id = X.uid();
    X.put("aprovacoes", id, { id, obraId: ob.id, tipo: "proposta", decisao: ok ? "aprovado" : "devolvido", em: X.nowIso(), valor, ...(motivo ? { motivo } : {}) });
    X.toast(en ? "Your answer was sent." : "A sua resposta foi enviada."); X.render();
  };
  const aceitar = () => X.askConfirm((en ? "Accept the proposal of " : "Aceitar a proposta de ") + X.eur(valor) + (en ? " (excl. VAT)?" : " sem IVA?"), en ? "Accept" : "Aceitar", () => gravar(true));
  const mudar = () => X.openForm({ title: en ? "Ask for changes" : "Pedir alterações", saveLabel: en ? "Send" : "Enviar", fields: [{ k: "motivo", l: en ? "What would you like to change?" : "O que gostaria de mudar?", t: "textarea", req: 1 }], onSave: (v: any) => gravar(false, v.motivo) });
  return (
    <div className="card">
      <div className="ch"><h3>{en ? "Proposal" : "Proposta"}</h3></div>
      <div className="cb">
        {dl([[en ? "Total excl. VAT" : "Valor total sem IVA", X.eur(valor)], [en ? "Sent on" : "Enviada em", X.fdate(ob.propostaEnviada)], [en ? "Valid until" : "Válida até", X.fdate(ob.propostaValidade)]])}
        {d ? <p style={{ marginTop: 12 }}><Pill t={d.decisao === "aprovado" ? (en ? "You accepted this proposal" : "Aceitou esta proposta") : (en ? "You asked for changes" : "Pediu alterações")} cls={d.decisao === "aprovado" ? "ok" : "warn"} /></p>
          : <div className="hc-bts" style={{ marginTop: 12 }}><button type="button" className="btn" onClick={mudar}>{en ? "Ask for changes" : "Pedir alterações"}</button><button type="button" className="btn primary" onClick={aceitar}>{en ? "Accept the proposal" : "Aceitar a proposta"}</button></div>}
      </div>
    </div>
  );
}

// ---------- Projeto de arquitetura e licenciamento, dentro da obra ----------
export function ProjetoLic({ X, ob }: { X: any; ob: any }) {
  const pj = X.projDaObra(ob);
  const ed = X.can("proj", 2);
  if (!pj)
    return (
      <div className="card">
        <Empty t="Esta obra ainda não tem projeto de arquitetura" p="O projeto guarda as fases (do programa base às telas finais), os honorários e os documentos para a câmara. Fica ligado a esta obra.">
          {ed ? <button type="button" className="btn primary" data-act="newProjObra" data-ob={ob.id}>+ Criar o projeto desta obra</button> : null}
        </Empty>
      </div>
    );
  const fases = X.list("fases").filter((f: any) => f.projetoId === pj.id).sort((a: any, b: any) => X.num(a.ordem) - X.num(b.ordem));
  const docs = X.list("docs").filter((d: any) => d.projetoId === pj.id);
  const ST: Record<string, [string, string]> = { prevista: ["Por faturar", ""], faturada: ["Faturada", "acc"], recebida: ["Recebida", "ok"] };
  const des = X.list("desenhos").filter((d: any) => d.obraId === ob.id || d.projetoId === pj.id);
  const faseDes = (X.DES_FASES as [string, string][]).filter(([k]) => des.some((d: any) => d.fase === k)).map(([, n]) => n).pop();
  return (
    <>
      <div className="card">
        <div className="ch"><h3>{pj.nome}</h3><a className="btn sm" href={"#projeto-" + pj.id}>Abrir o projeto</a></div>
        <div className="cb">
          {dl([["Fase do projeto", faseDes || "Ainda sem desenhos"], ["Pedido à câmara", pj.tipo], ["Câmara", pj.camara], ["N.º do processo", pj.processo], ["Documentos para a câmara", docs.length ? docs.length + " preparados" : "Nenhum ainda"]])}
          <p className="muted" style={{ marginTop: 12 }}>A «fase do projeto» é onde o desenho vai (programa base, estudo prévio, anteprojeto, licenciamento, execução…). O «pedido à câmara» é o tipo de processo que se entrega. São coisas diferentes.</p>
        </div>
      </div>
      <div className="card">
        <div className="ch"><h3>Fases e honorários</h3></div>
        {fases.length ? (
          <div className="tw"><table><thead><tr><th>Fase</th><th>Estado</th>{X.can("custos") || X.can("fat") ? <th className="r">Valor</th> : null}</tr></thead>
            <tbody>{fases.map((f: any) => <tr key={f.id}><td>{f.nome}</td><td><Pill t={(ST[f.estado] || ST.prevista)[0]} cls={(ST[f.estado] || ST.prevista)[1]} /></td>{X.can("custos") || X.can("fat") ? <td className="r">{X.eur(X.num(f.valor))}</td> : null}</tr>)}</tbody></table></div>
        ) : <div className="cb muted">Este projeto ainda não tem fases.</div>}
      </div>
    </>
  );
}

// ---------- Cronograma: etapas da obra numa linha do tempo ----------
export function Cronograma({ X, ob }: { X: any; ob: any }) {
  const ed = X.can("obras", 2);
  const et = X.list("etapas").filter((e: any) => e.obraId === ob.id).sort((a: any, b: any) => String(a.inicio || "9").localeCompare(String(b.inicio || "9")) || X.num(a.ordem) - X.num(b.ordem));
  const orc = X.obraOrc(ob) || X.list("orcamentos").filter((o: any) => o.obraId === ob.id).pop();
  const caps: any[] = (orc && (orc.caps || orc.capitulos)) || [];
  const falta = caps.filter((c: any) => !et.some((e: any) => e.capId === c.id || e.nome === (c.nome || c.desig)));
  const criar = () => {
    falta.forEach((c: any, i: number) => { const id = X.uid(); X.put("etapas", id, { id, obraId: ob.id, capId: c.id, nome: c.nome || c.desig || "Capítulo " + (i + 1), estado: "por-fazer", ordem: et.length + i + 1 }); });
    X.toast(falta.length + " etapas criadas a partir do orçamento. Falta pôr as datas."); X.render();
  };
  const comData = et.filter((e: any) => e.inicio && e.fim);
  const ini = [ob.inicio, ...comData.map((e: any) => e.inicio)].filter(Boolean).sort()[0];
  const fim = [ob.conclusao, ...comData.map((e: any) => e.fim)].filter(Boolean).sort().pop();
  const total = ini && fim ? Math.max(1, X.diffDays(ini, fim)) : 0;
  const pos = (d: string) => Math.max(0, Math.min(100, (X.diffDays(ini, d) / total) * 100));
  const hoje = X.today();
  const COR: Record<string, string> = { feito: "var(--ok,#2e7d32)", "em-curso": "var(--petroleo)", "por-fazer": "var(--borda)" };
  return (
    <div className="card crono">
      <div className="ch"><h3>Cronograma</h3>
        <span style={{ display: "flex", gap: 6 }}>
          {ed && falta.length ? <button type="button" className="btn sm" onClick={criar}>Criar etapas do orçamento ({falta.length})</button> : null}
          {ed ? <button type="button" className="btn sm" data-act="newEtp" data-ob={ob.id}>+ Etapa</button> : null}
        </span>
      </div>
      {!et.length ? <Empty t="Ainda não há etapas" p="Crie as etapas a partir dos capítulos do orçamento, ou uma a uma, e dê-lhes datas. O dono de obra vê o mesmo calendário na área dele." />
        : !total ? <div className="cb muted">Ponha as datas de início e de fim nas etapas (ou na obra) para ver a linha do tempo.</div> : (
          <div className="cb">
            <div className="crono-eixo"><span>{X.fdate(ini)}</span><span>{X.fdate(fim)}</span></div>
            {et.map((e: any) => (
              <div key={e.id} className="crono-l">
                <button type="button" className="crono-n" data-act={ed ? "editEtp" : undefined} data-id={e.id} disabled={!ed} title={ed ? "Editar a etapa" : undefined}>{e.nome}</button>
                <div className="crono-t">
                  {hoje >= ini && hoje <= fim ? <i className="crono-hoje" style={{ left: pos(hoje) + "%" }} /> : null}
                  {e.inicio && e.fim ? <b style={{ left: pos(e.inicio) + "%", width: Math.max(1.5, pos(e.fim) - pos(e.inicio)) + "%", background: COR[e.estado] || COR["por-fazer"] }} title={X.fdate(e.inicio) + " – " + X.fdate(e.fim)} /> : <span className="muted crono-sd">sem datas</span>}
                </div>
              </div>
            ))}
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Cinzento: por fazer · azul: em curso · verde: feito · linha vertical: hoje.</div>
          </div>
        )}
    </div>
  );
}

// ---------- Compras: pedidos de cotação a vários fornecedores e comparação ----------
// A coleção «cotacoes» tem preços: só se usa depois de a base de dados a proteger (migração 20261218200000).
function useCotacoesProntas(X: any) {
  const [ok, setOk] = useState<boolean | null>(X.mode === "cloud" ? null : true);
  useEffect(() => {
    if (X.mode !== "cloud" || !X.sb) return;
    let vivo = true;
    X.sb.rpc("colecoes_valores").then((r: any) => { if (vivo) setOk(!r.error && Array.isArray(r.data) && r.data.includes("cotacoes")); }, () => { if (vivo) setOk(false); });
    return () => { vivo = false; };
  }, [X.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  return ok;
}
export function Compras({ X, ob }: { X: any; ob: any }) {
  const pronto = useCotacoesProntas(X);
  const ed = X.can("custos", 2);
  if (!X.can("custos")) return <div className="card"><div className="cb muted">As cotações têm preços: só as vê quem tem acesso aos custos.</div></div>;
  if (pronto === null) return <div className="card"><div className="cb muted">A carregar…</div></div>;
  if (!pronto) return <div className="card"><Empty t="Cotações ainda não disponíveis nesta base de dados" p="Esta parte guarda preços de fornecedores. Só fica ligada depois de o Afonso aplicar a atualização da base de dados que protege esses valores." /></div>;
  const cs = X.list("cotacoes").filter((c: any) => c.obraId === ob.id).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const forn = [["", "— Escolha —"]].concat(X.list("fornecedores").concat(X.list("subempreiteiros")).filter((f: any) => f.ativo !== false).map((f: any) => [f.id, f.nome]));
  const nomeF = (id: string) => (X.S.fornecedores[id] || X.S.subempreiteiros[id] || {}).nome || "Fornecedor";
  const novo = () => X.openForm({
    title: "Novo pedido de cotação", values: { data: X.today(), un: "un" },
    fields: [{ k: "desc", l: "O que é preciso", req: 1, full: 1, ph: "ex.: Caixilharia em alumínio, 12 vãos" }, { k: "qtd", l: "Quantidade", t: "number" }, { k: "un", l: "Unidade" }, { k: "data", l: "Data do pedido", t: "date" }, { k: "ate", l: "Resposta até", t: "date" }],
    onSave: (v: any) => { const id = X.uid(); X.put("cotacoes", id, { id, obraId: ob.id, respostas: [], ...v }); X.render(); },
  });
  const resposta = (c: any) => X.openForm({
    title: "Resposta de um fornecedor", values: {},
    fields: [{ k: "fornId", l: "Fornecedor", t: "select", o: forn, req: 1 }, { k: "preco", l: "Preço total sem IVA (€)", t: "number", req: 1 }, { k: "prazo", l: "Prazo de entrega (dias)", t: "number" }, { k: "nota", l: "Condições ou notas", t: "textarea", full: 1 }],
    onSave: (v: any) => { X.put("cotacoes", c.id, { ...c, respostas: (c.respostas || []).filter((r: any) => r.fornId !== v.fornId).concat([{ ...v, em: X.today() }]) }); X.render(); },
  });
  const escolher = (c: any, r: any) => { X.put("cotacoes", c.id, { ...c, escolhida: r.fornId, escolhidaEm: X.today() }); X.toast("Ficou escolhido: " + nomeF(r.fornId) + "."); X.render(); };
  return (
    <div className="card">
      <div className="ch"><h3>Pedidos de cotação</h3>{ed ? <button type="button" className="btn sm primary" onClick={novo}>+ Pedido de cotação</button> : null}</div>
      {!cs.length ? <Empty t="Ainda não há pedidos de cotação" p="Peça preço a vários fornecedores para a mesma coisa e compare aqui. O mais barato fica assinalado." /> : cs.map((c: any) => {
        const rs = [...(c.respostas || [])].sort((a: any, b: any) => X.num(a.preco) - X.num(b.preco));
        return (
          <div key={c.id} className="cb cot">
            <div className="cot-cab"><strong>{c.desc}</strong><span className="muted">{c.qtd ? c.qtd + " " + (c.un || "") + " · " : ""}pedido a {X.fdate(c.data)}{c.ate ? " · resposta até " + X.fdate(c.ate) : ""}</span>
              {ed ? <button type="button" className="btn sm" onClick={() => resposta(c)}>+ Resposta</button> : null}</div>
            {rs.length ? (
              <div className="tw"><table><thead><tr><th>Fornecedor</th><th className="r">Preço sem IVA</th><th className="r">Prazo</th><th>Notas</th><th /></tr></thead>
                <tbody>{rs.map((r: any, i: number) => (
                  <tr key={r.fornId} className={cx(c.escolhida === r.fornId && "tot")}>
                    <td>{nomeF(r.fornId)} {i === 0 && rs.length > 1 ? <Pill t="Mais barato" cls="ok" /> : null} {c.escolhida === r.fornId ? <Pill t="Escolhido" cls="acc" /> : null}</td>
                    <td className="r">{X.eur(X.num(r.preco))}</td><td className="r">{r.prazo ? r.prazo + " dias" : "—"}</td><td>{r.nota || ""}</td>
                    <td className="r">{ed && c.escolhida !== r.fornId ? <button type="button" className="btn sm" onClick={() => escolher(c, r)}>Escolher</button> : null}</td>
                  </tr>
                ))}</tbody></table></div>
            ) : <div className="muted">Ainda sem respostas.</div>}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Subempreitadas: autos de medição dos subempreiteiros, com retenção ----------
// Ficam nos custos da obra (origem «autosub»), que a base de dados já esconde ao encarregado.
export const autosSub = (X: any, ob: any) => X.list("custos").filter((c: any) => c.obraId === ob.id && c.origem === "autosub").sort((a: any, b: any) => String(a.data).localeCompare(String(b.data)));
export function Subempreitadas({ X, ob }: { X: any; ob: any }) {
  if (!X.can("custos")) return <div className="card"><div className="cb muted">Os autos dos subempreiteiros têm valores: só os vê quem tem acesso aos custos.</div></div>;
  const ed = X.can("custos", 2);
  const as = autosSub(X, ob);
  const subs = [["", "— Escolha —"]].concat(X.list("subempreiteiros").filter((s: any) => s.ativo !== false).map((s: any) => [s.id, s.nome]));
  const form = (a?: any) => X.openForm({
    title: a ? "Auto do subempreiteiro" : "Novo auto de subempreiteiro",
    intro: "O valor medido conta como custo da obra. A retenção fica por pagar até ser libertada (normalmente no fim da garantia).",
    values: a || { data: X.today(), retencaoPct: X.blank(ob.retencao) ? X.cfg().retencao : ob.retencao, autoliq: true },
    fields: [{ k: "subId", l: "Subempreiteiro", t: "select", o: subs, req: 1 }, { k: "numAuto", l: "N.º do auto", ph: "ex.: 3" }, { k: "data", l: "Data", t: "date", req: 1 },
      { k: "desc", l: "Trabalhos medidos", req: 1, full: 1, ph: "ex.: Alvenarias do piso 1" }, { k: "valor", l: "Valor medido sem IVA (€)", t: "number", req: 1 }, { k: "retencaoPct", l: "Retenção (%)", t: "number" },
      { k: "autoliq", l: "IVA em autoliquidação (a fatura do subempreiteiro vem sem IVA). Confirme com o contabilista.", t: "check" },
      { k: "numDoc", l: "N.º da fatura do subempreiteiro" }, { k: "pago", l: "Pago em", t: "date" }],
    onSave: (v: any) => {
      const id = a ? a.id : X.uid(), s = X.S.subempreiteiros[v.subId] || {};
      X.put("custos", id, { ...(a || {}), id, obraId: ob.id, origem: "autosub", tipoDoc: v.numDoc ? "Fatura" : (a && a.tipoDoc) || "", fornRef: v.subId, entidade: s.nome || "", nif: s.nif || "", ivaPct: v.autoliq ? "" : X.cfg().iva, ...v });
      X.render();
    },
  });
  const tot = as.reduce((n: number, a: any) => n + X.num(a.valor), 0);
  const ret = as.reduce((n: number, a: any) => n + (a.retLibertada ? 0 : X.num(a.valor) * X.num(a.retencaoPct) / 100), 0);
  return (
    <>
      <div className="kpis"><Kpi l="Medido aos subempreiteiros" v={X.eur(tot)} s={as.length + (as.length === 1 ? " auto" : " autos")} /><Kpi l="Retido por libertar" v={X.eur(ret)} s="fica por pagar até ao fim da garantia" cls={ret ? "warn" : ""} /></div>
      <div className="card">
        <div className="ch"><h3>Autos dos subempreiteiros</h3>{ed ? <button type="button" className="btn sm primary" onClick={() => form()}>+ Auto de subempreiteiro</button> : null}</div>
        {as.length ? (
          <div className="tw"><table><thead><tr><th>Data</th><th>Subempreiteiro</th><th>Trabalhos</th><th className="r">Valor</th><th className="r">Retenção</th><th>Pagamento</th></tr></thead>
            <tbody>{as.map((a: any) => (
              <tr key={a.id} className={ed ? "click" : ""} onClick={ed ? () => form(a) : undefined}>
                <td className="nw">{X.fdate(a.data)}</td><td>{a.entidade || "—"}{a.numAuto ? <div className="muted" style={{ fontSize: 11.5 }}>Auto n.º {a.numAuto}</div> : null}</td><td>{a.desc}</td>
                <td className="r">{X.eur(X.num(a.valor))}</td><td className="r">{X.eur(X.num(a.valor) * X.num(a.retencaoPct) / 100)}{a.retLibertada ? <div className="muted" style={{ fontSize: 11.5 }}>libertada a {X.fdate(a.retLibertada)}</div> : null}</td>
                <td>{a.pago ? <Pill t={"Pago a " + X.fdate(a.pago)} cls="ok" /> : <Pill t="Por pagar" cls="warn" />}</td>
              </tr>
            ))}</tbody></table></div>
        ) : <Empty t="Ainda não há autos de subempreiteiros" p="Registe aqui o que cada subempreiteiro mediu em cada mês, com a retenção. Entra sozinho nos custos da obra." />}
      </div>
    </>
  );
}

// ---------- Garantia: prazo, reclamações e libertação das retenções ----------
export function Garantia({ X, ob }: { X: any; ob: any }) {
  const ed = X.can("obras", 2), fin = X.can("custos") || X.can("fat");
  const c = X.obraCalc(ob);
  const meses = X.blank(ob.garantia) ? X.num(X.cfg().garantia) : X.num(ob.garantia);
  const fimG = ob.rececao ? (() => { const d = new Date(ob.rececao + "T12:00:00"); d.setMonth(d.getMonth() + meses); return d.toISOString().slice(0, 10); })() : "";
  const falta = dias(X, fimG);
  const recs = X.list("ocorrencias").filter((o: any) => o.obraId === ob.id && o.tipo === "garantia").sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const subsRet = X.can("custos") ? autosSub(X, ob).filter((a: any) => X.num(a.retencaoPct) > 0) : [];
  const rececao = () => X.openForm({ title: "Receção da obra", intro: "A garantia conta a partir da data da receção provisória.", values: { rececao: ob.rececao || X.today(), garantia: meses },
    fields: [{ k: "rececao", l: "Data da receção provisória", t: "date", req: 1 }, { k: "garantia", l: "Garantia (meses)", t: "number", hint: "Em empreitadas, o habitual são 60 meses." }],
    onSave: (v: any) => { X.put("obras", ob.id, { ...X.S.obras[ob.id], ...v }); X.render(); } });
  const reclamar = (o?: any) => X.openForm({ title: o ? "Reclamação" : "Nova reclamação", values: o || { data: X.today(), estado: "aberta" },
    fields: [{ k: "data", l: "Data", t: "date", req: 1 }, { k: "texto", l: "O que o cliente reclama", t: "textarea", req: 1, full: 1 }, { k: "local", l: "Onde", ph: "ex.: casa de banho do piso 1" },
      { k: "estado", l: "Estado", t: "select", o: [["aberta", "Por reparar"], ["resolvida", "Reparada"]] }, { k: "resolvida", l: "Reparada em", t: "date" }, { k: "reparacao", l: "O que se fez", t: "textarea", full: 1 }],
    onSave: (v: any) => { const id = o ? o.id : X.uid(); X.put("ocorrencias", id, { ...(o || {}), id, obraId: ob.id, tipo: "garantia", ...v }); X.render(); } });
  const libCliente = () => X.openForm({ title: "Libertação da retenção pelo dono de obra", values: { retLibertada: ob.retLibertada || X.today(), retLibertadaValor: ob.retLibertadaValor || X.round2(c.retido || 0) },
    fields: [{ k: "retLibertada", l: "Recebida em", t: "date", req: 1 }, { k: "retLibertadaValor", l: "Valor recebido (€)", t: "number", req: 1 }],
    onSave: (v: any) => { X.put("obras", ob.id, { ...X.S.obras[ob.id], ...v }); X.toast("Libertação da retenção registada."); X.render(); } });
  const libSub = (a: any) => X.askConfirm("Registar que pagou a retenção a " + (a.entidade || "este subempreiteiro") + "?", "Registar", () => { X.put("custos", a.id, { ...a, retLibertada: X.today() }); X.render(); });
  return (
    <>
      <div className="card">
        <div className="ch"><h3>Prazo de garantia</h3>{ed ? <button type="button" className="btn sm" onClick={rececao}>{ob.rececao ? "Alterar" : "Registar a receção da obra"}</button> : null}</div>
        <div className="cb">
          {!ob.rececao ? <span className="muted">Quando a obra for entregue, registe a data da receção: a garantia começa a contar aí.</span>
            : <>{falta != null && falta <= 60 && falta >= 0 ? <div className="note">A garantia termina daqui a {falta} dias. Veja se há reclamações por fechar e retenções por libertar.</div> : null}
              {dl([["Receção provisória", X.fdate(ob.rececao)], ["Garantia", meses + " meses"], ["Fim da garantia", X.fdate(fimG)], ["Situação", falta == null ? "—" : falta < 0 ? "Terminada" : "Faltam " + falta + " dias"]])}</>}
        </div>
      </div>
      <div className="card">
        <div className="ch"><h3>Reclamações e reparações</h3>{ed ? <button type="button" className="btn sm" onClick={() => reclamar()}>+ Reclamação</button> : null}</div>
        {recs.length ? (
          <div className="tw"><table><thead><tr><th>Data</th><th>Reclamação</th><th>Estado</th><th>Reparação</th></tr></thead>
            <tbody>{recs.map((o: any) => (
              <tr key={o.id} className={ed ? "click" : ""} onClick={ed ? () => reclamar(o) : undefined}>
                <td className="nw">{X.fdate(o.data)}</td><td>{o.texto}{o.local ? <div className="muted" style={{ fontSize: 11.5 }}>{o.local}</div> : null}</td>
                <td>{o.estado === "resolvida" ? <Pill t={"Reparada" + (o.resolvida ? " a " + X.fdate(o.resolvida) : "")} cls="ok" /> : <Pill t="Por reparar" cls="warn" />}</td><td>{o.reparacao || ""}</td>
              </tr>
            ))}</tbody></table></div>
        ) : <div className="cb muted">Sem reclamações registadas.</div>}
      </div>
      {fin ? (
        <div className="card">
          <div className="ch"><h3>Retenções</h3></div>
          <div className="cb">
            {dl([["A receber do dono de obra", X.eur(c.retido || 0)],
              ["Libertação", ob.retLibertada ? "Recebidos " + X.eur(X.num(ob.retLibertadaValor)) + " a " + X.fdate(ob.retLibertada) : (c.retido ? "Por libertar" : "Nada retido")]])}
            {ed && c.retido && !ob.retLibertada ? <button type="button" className="btn sm" style={{ marginTop: 10 }} onClick={libCliente}>Registar a libertação</button> : null}
          </div>
          {subsRet.length ? (
            <div className="tw"><table><thead><tr><th>A pagar a subempreiteiros</th><th className="r">Retido</th><th /></tr></thead>
              <tbody>{subsRet.map((a: any) => (
                <tr key={a.id}><td>{a.entidade || "—"}<div className="muted" style={{ fontSize: 11.5 }}>{a.desc}</div></td><td className="r">{X.eur(X.num(a.valor) * X.num(a.retencaoPct) / 100)}</td>
                  <td className="r">{a.retLibertada ? <Pill t={"Paga a " + X.fdate(a.retLibertada)} cls="ok" /> : X.can("custos", 2) ? <button type="button" className="btn sm" onClick={() => libSub(a)}>Registar pagamento</button> : <Pill t="Por pagar" cls="warn" />}</td></tr>
              ))}</tbody></table></div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
