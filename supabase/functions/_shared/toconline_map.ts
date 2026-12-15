// Ligação ao TOConline: regras puras (sem rede), usadas pela função do servidor e testadas à parte.
// Documentação da API: https://api-docs.toconline.pt (OAuth 2.0 com código de autorização; JSON:API).

export type FaturaAuto = {
  numeroAuto: number | string; obraCodigo: string; obraDesignacao: string;
  clienteNome: string; clienteNif: string; clienteEmail?: string;
  valor: number; ivaPct: number; retencaoGarantiaPct?: number; data?: string;
};

const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

// NIF português: 9 algarismos e dígito de controlo (módulo 11).
export function nifValido(nif: string): boolean {
  const n = String(nif || "").replace(/\D/g, "");
  if (!/^\d{9}$/.test(n)) return false;
  let s = 0;
  for (let i = 0; i < 8; i++) s += Number(n[i]) * (9 - i);
  const c = 11 - (s % 11);
  return Number(n[8]) === (c >= 10 ? 0 : c);
}

// Antes de emitir: o que impede a fatura (texto para o utilizador). Vazio = pode emitir.
export function problemasFatura(f: FaturaAuto): string[] {
  const p: string[] = [];
  if (!f.clienteNome) p.push("A obra não tem cliente associado.");
  if (!nifValido(f.clienteNif)) p.push("O cliente não tem um NIF válido na ficha. Sem NIF, o TOConline não sabe a quem faturar.");
  if (!(f.valor > 0)) p.push("O auto não tem valor a faturar.");
  if (!(f.ivaPct > 0))
    p.push("Faturas sem IVA (isenção ou autoliquidação na construção civil) precisam do motivo de isenção: por agora emitem-se à mão no TOConline. A confirmar com o contabilista.");
  return p;
}

// Corpo do pedido POST /api/v1/commercial_sales_documents (fatura FT).
// A retenção de garantia da obra NÃO é a "retention" do TOConline (essa é a retenção na fonte de IRS/IRC):
// fica nas observações, e o cliente desconta-a no pagamento, como hoje.
export function corpoFatura(f: FaturaAuto, opc: { customerId?: string | number; serie?: string; regiaoIva?: string }) {
  const obs = [`Auto de medição n.º ${f.numeroAuto} da obra ${f.obraCodigo}.`];
  if (f.retencaoGarantiaPct && f.retencaoGarantiaPct > 0)
    obs.push(`Retenção de garantia de ${String(f.retencaoGarantiaPct).replace(".", ",")} % (${(r2(f.valor * f.retencaoGarantiaPct / 100)).toFixed(2).replace(".", ",")} €), a descontar no pagamento.`);
  const corpo: Record<string, unknown> = {
    document_type: "FT",
    customer_business_name: f.clienteNome,
    customer_tax_registration_number: String(f.clienteNif).replace(/\D/g, ""),
    vat_included_prices: false,
    notes: obs.join(" "),
    lines: [
      {
        item_type: "Service",
        description: `Auto de medição n.º ${f.numeroAuto} · ${f.obraCodigo} ${f.obraDesignacao}`.trim(),
        quantity: 1,
        unit_price: r2(f.valor),
        tax_percentage: f.ivaPct,
        tax_country_region: opc.regiaoIva || "PT",
      },
    ],
  };
  if (opc.customerId != null) corpo.customer_id = opc.customerId;
  if (opc.serie) corpo.document_series_prefix = opc.serie;
  if (f.data) corpo.date = f.data;
  return corpo;
}

// Corpo do pedido POST /customers (JSON:API).
export function corpoCliente(f: FaturaAuto) {
  return {
    data: {
      type: "customers",
      attributes: {
        tax_registration_number: String(f.clienteNif).replace(/\D/g, ""),
        business_name: f.clienteNome,
        ...(f.clienteEmail ? { email: f.clienteEmail } : {}),
        tax_country_region: "PT",
        country_iso_alpha_2: "PT",
      },
    },
  };
}

// A resposta vem em JSON:API ({ data: { id, attributes } }) ou plana; o número do documento pode ter
// nomes diferentes conforme a versão da API. Procura nos nomes conhecidos.
export function lerDocumento(resp: any): { id: string | null; numero: string | null; total: number | null } {
  const d = resp && resp.data ? (Array.isArray(resp.data) ? resp.data[0] : resp.data) : resp;
  const a = (d && d.attributes) || d || {};
  const id = d && d.id != null ? String(d.id) : a.id != null ? String(a.id) : null;
  const numero = a.document_no ?? a.document_number ?? a.number ?? a.doc_number ?? null;
  const total = a.gross_total ?? a.total ?? a.net_total ?? null;
  return { id, numero: numero != null ? String(numero) : null, total: total != null ? Number(total) : null };
}
// GET /customers?filter[tax_registration_number]=… → id do cliente (procura também na lista, se o filtro não existir).
export function clienteDaLista(resp: any, nif: string): string | null {
  const n = String(nif).replace(/\D/g, "");
  const lista = resp && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
  const c = lista.find((x: any) => String((x.attributes || x).tax_registration_number || "").replace(/\D/g, "") === n);
  return c ? String(c.id) : null;
}
// GET /api/url_for_print/<id> → endereço do PDF (scheme + "://" + host + path).
export function urlDoPdf(resp: any): string | null {
  const d = resp && resp.data ? resp.data : resp;
  const a = (d && d.attributes) || d || {};
  return a.scheme && a.host && a.path ? `${a.scheme}://${a.host}${a.path}` : null;
}
