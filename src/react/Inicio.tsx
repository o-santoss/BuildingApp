import { useState } from "react";
import "./inicio.css";

// Página inicial (marketing), mostrada a quem chega sem sessão iniciada.
// "Entrar" e "Criar conta" levam à app com ?entrar / ?registar; "Ver a demonstração" com ?demo.
const ENTRAR = "?entrar";
const REGISTAR = "?registar";
const DEMO = "?demo";

type Perfil = { k: string; nome: string; titulo: string; texto: string; pontos: string[] };

const PERFIS: Perfil[] = [
  {
    k: "construtor",
    nome: "Construtor",
    titulo: "Saiba quanto ganha em cada obra, antes de ser tarde.",
    texto: "Orçamento, autos e custos ligados entre si. A margem de cada obra atualiza-se sozinha, sem folhas de Excel ao fim do mês.",
    pontos: ["Orçamentos por capítulos e composições de custo", "Autos de medição com retenção e aprovação do cliente", "Margem e tesouraria de cada obra num só ecrã"],
  },
  {
    k: "pm",
    nome: "Gestor de projeto",
    titulo: "Prazos, tarefas e aprovações sem perseguir ninguém.",
    texto: "Toda a equipa trabalha na mesma obra, com a mesma informação. Vê o que está atrasado e quem tem de agir.",
    pontos: ["Planeamento e tarefas por obra", "Aprovações registadas com nome e data", "Avisos quando algo precisa da sua atenção"],
  },
  {
    k: "tecnico",
    nome: "Engenheiro e arquiteto",
    titulo: "Acabe com a pergunta «esta é a versão certa?».",
    texto: "Os desenhos ficam organizados por revisão. Em obra só se vê a revisão em vigor, e cada visto fica registado.",
    pontos: ["Desenhos por revisão, sempre a última em obra", "Visto de leitura com nome e hora", "Fichas técnicas e documentos da obra"],
  },
  {
    k: "encarregado",
    nome: "Encarregado",
    titulo: "Tudo o que precisa em obra, no telemóvel.",
    texto: "Diário, fotos, tarefas e desenhos em poucos toques. Sem valores nem preços: o encarregado só vê o que precisa para trabalhar.",
    pontos: ["Diário de obra e fotografias", "Tarefas do dia e presenças da equipa", "Desenhos em vigor, sempre à mão"],
  },
  {
    k: "dono",
    nome: "Dono de obra",
    titulo: "Acompanhe a sua obra num só sítio.",
    texto: "Quando o construtor o convida, entra com a conta grátis e vê a informação que a equipa partilha consigo. Menos telefonemas, mais coisas por escrito.",
    pontos: ["Conta grátis, sem subscrição", "Acesso só à obra para onde foi convidado", "Informação partilhada pela equipa, sempre em dia"],
  },
];

const PERGUNTAS: [string, string][] = [
  ["Preciso de instalar alguma coisa?", "Não. O Construction Desk abre no browser, no computador, no tablet ou no telemóvel. Basta entrar com o seu email."],
  ["Posso experimentar antes de decidir?", "Sim. Pode abrir a demonstração agora mesmo, com obras fictícias, sem criar conta."],
  ["O que inclui a conta grátis?", "Com a conta grátis entra nos projetos para onde foi convidado. Para criar as suas próprias obras, gerir a equipa e usar todas as funcionalidades, subscreve a app e passa a administrador da sua empresa."],
  ["O encarregado vê os preços e os custos?", "Nunca. Os valores ficam escondidos pela própria base de dados, não apenas pelo ecrã. O encarregado vê só o que precisa para trabalhar."],
  ["Onde ficam guardados os meus dados?", "Em servidores na União Europeia, de acordo com o RGPD. Cada empresa vê apenas os seus dados e pode exportá-los quando quiser."],
  ["Posso convidar pessoas de fora da empresa?", "Sim. Arquitetos, fiscalização ou o dono de obra podem ser convidados só para a obra onde trabalham, sem verem os dados internos da empresa."],
];

function Ic({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: d }} />
  );
}

const IC = {
  obra: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>',
  auto: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
  custo: '<path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 5-6"/>',
  desenho: '<path d="M3 21l6-18 3 9 3-6 6 15z"/>',
  foto: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l2-3h4l2 3"/>',
  tarefa: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  cadeado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  ue: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  exportar: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
  telemovel: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  visto: '<path d="M20 6L9 17l-5-5"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

// Ilustração da app feita em HTML (não é uma captura real; os números são de exemplo).
function Montra() {
  return (
    <div className="lp-montra" aria-hidden="true">
      <div className="lp-m-topo"><i /><i /><i /><span>Construction Desk · Obras</span></div>
      <div className="lp-m-corpo">
        <div className="lp-m-cab">
          <div>
            <small>Obra em curso</small>
            <strong>Moradia T3 · Braga</strong>
          </div>
          <span className="lp-m-estado">Em curso</span>
        </div>
        <div className="lp-m-kpis">
          <div><small>Executado</small><b>62%</b><em className="lp-m-barra"><i style={{ width: "62%" }} /></em></div>
          <div><small>Margem prevista</small><b>18,4%</b><em className="lp-ok">dentro do previsto</em></div>
          <div><small>Por faturar</small><b>24 300 €</b><em>auto n.º 4 pronto</em></div>
        </div>
        <ul className="lp-m-lista">
          <li><span className="lp-m-ic ok"><Ic d={IC.visto} /></span>Auto n.º 3 aprovado<small>ontem</small></li>
          <li><span className="lp-m-ic"><Ic d={IC.desenho} /></span>Planta do piso 1 · revisão C em vigor<small>há 2 h</small></li>
          <li><span className="lp-m-ic alerta"><Ic d={IC.custo} /></span>Custos de betão acima do orçamento<small>hoje</small></li>
        </ul>
      </div>
    </div>
  );
}

export default function Inicio() {
  const [perfil, setPerfil] = useState(PERFIS[0].k);
  const p = PERFIS.find((x) => x.k === perfil) || PERFIS[0];
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-in">
          <a className="lp-marca" href="./" aria-label="Construction Desk, página inicial">
            <img src="/logo-lpj-sports.jpg" alt="" />
            <span>Construction Desk</span>
          </a>
          <nav className="lp-links" aria-label="Secções">
            <a href="#funcionalidades">Funcionalidades</a>
            <a href="#para-quem">Para quem</a>
            <a href="#planos">Planos</a>
            <a href="#perguntas">Perguntas</a>
          </nav>
          <div className="lp-nav-acoes">
            <a className="lp-btn lp-btn-texto" href={ENTRAR}>Entrar</a>
            <a className="lp-btn lp-btn-pri" href={REGISTAR}>Criar conta grátis</a>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-in">
            <div className="lp-hero-txt">
              <p className="lp-eyebrow">Gestão de obra, feita em Portugal</p>
              <h1>Controle cada obra, do orçamento ao último auto.</h1>
              <p className="lp-lead">
                Obras, autos de medição, custos e desenhos num só sítio. A equipa toda na mesma página, e cada pessoa vê só o que precisa.
              </p>
              <div className="lp-ctas">
                <a className="lp-btn lp-btn-pri lp-btn-grande" href={REGISTAR}>Criar conta grátis <Ic d={IC.seta} /></a>
                <a className="lp-btn lp-btn-sec lp-btn-grande" href={DEMO}>Ver a demonstração</a>
              </div>
              <ul className="lp-garantias">
                <li><Ic d={IC.visto} />Sem instalar nada</li>
                <li><Ic d={IC.visto} />Dados na União Europeia</li>
                <li><Ic d={IC.visto} />Demonstração sem registo</li>
              </ul>
            </div>
            <Montra />
          </div>
        </section>

        <section className="lp-dor">
          <div className="lp-wrap">
            <h2>Ainda gere obras entre Excel, WhatsApp e papéis?</h2>
            <div className="lp-dor-grelha">
              <div><b>Margens que só se conhecem no fim</b><p>Quando se descobre que a obra deu prejuízo, já não há nada a fazer.</p></div>
              <div><b>Desenhos desatualizados em obra</b><p>Alguém constrói pela revisão antiga e o erro paga-se caro.</p></div>
              <div><b>Autos e aprovações perdidos</b><p>Emails, mensagens e papéis espalhados atrasam a faturação.</p></div>
            </div>
            <p className="lp-dor-sol">O Construction Desk junta tudo numa só ferramenta, pensada para a construção em Portugal.</p>
          </div>
        </section>

        <section className="lp-sec" id="funcionalidades">
          <div className="lp-wrap">
            <p className="lp-eyebrow">Funcionalidades</p>
            <h2>Tudo o que a obra precisa, ligado entre si</h2>
            <div className="lp-func">
              <article><span className="lp-func-ic"><Ic d={IC.obra} /></span><h3>Obras</h3><p>Ficha de cada obra com cliente, equipa, estado e prazos. Veja todas as obras num relance.</p></article>
              <article><span className="lp-func-ic"><Ic d={IC.auto} /></span><h3>Autos de medição</h3><p>Do orçamento ao auto em minutos, com retenção e aprovação do cliente registada.</p></article>
              <article><span className="lp-func-ic"><Ic d={IC.custo} /></span><h3>Custos e margem</h3><p>Registe custos à medida que acontecem e acompanhe a margem real de cada obra.</p></article>
              <article><span className="lp-func-ic"><Ic d={IC.desenho} /></span><h3>Desenhos e vistos</h3><p>Revisões organizadas, só a versão em vigor em obra, e prova de quem viu cada desenho.</p></article>
              <article><span className="lp-func-ic"><Ic d={IC.foto} /></span><h3>Diário e fotografias</h3><p>O que aconteceu em cada dia, com fotos tiradas em obra pelo telemóvel.</p></article>
              <article><span className="lp-func-ic"><Ic d={IC.tarefa} /></span><h3>Tarefas e planeamento</h3><p>Quem faz o quê e até quando, com avisos antes de os prazos derraparem.</p></article>
            </div>
          </div>
        </section>

        <section className="lp-sec lp-sec-alt" id="para-quem">
          <div className="lp-wrap">
            <p className="lp-eyebrow">Para quem</p>
            <h2>Uma ferramenta, cada pessoa com a sua vista</h2>
            <div className="lp-tabs" role="tablist" aria-label="Perfis">
              {PERFIS.map((x) => (
                <button key={x.k} type="button" role="tab" id={"tab-" + x.k} aria-selected={x.k === perfil} aria-controls="lp-perfil" className={x.k === perfil ? "on" : ""} onClick={() => setPerfil(x.k)}>
                  {x.nome}
                </button>
              ))}
            </div>
            <div className="lp-perfil" id="lp-perfil" role="tabpanel" aria-labelledby={"tab-" + p.k}>
              <div>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <a className="lp-btn lp-btn-pri" href={REGISTAR}>Começar como {p.nome.toLowerCase()} <Ic d={IC.seta} /></a>
              </div>
              <ul>
                {p.pontos.map((t) => (<li key={t}><Ic d={IC.visto} />{t}</li>))}
              </ul>
            </div>
          </div>
        </section>

        <section className="lp-sec" id="como-funciona">
          <div className="lp-wrap">
            <p className="lp-eyebrow">Como funciona</p>
            <h2>A trabalhar em três passos</h2>
            <ol className="lp-passos">
              <li><b>1</b><h3>Crie a sua conta grátis</h3><p>Só precisa de um email. Já pode entrar nos projetos para onde o convidarem.</p></li>
              <li><b>2</b><h3>Subscreva e crie a primeira obra</h3><p>Com a subscrição passa a administrador da sua empresa e desbloqueia tudo.</p></li>
              <li><b>3</b><h3>Convide a equipa</h3><p>Cada pessoa entra com o seu perfil e vê só o que lhe diz respeito.</p></li>
            </ol>
          </div>
        </section>

        <section className="lp-sec lp-sec-alt" id="planos">
          <div className="lp-wrap">
            <p className="lp-eyebrow">Planos</p>
            <h2>Comece grátis. Subscreva quando precisar de mais.</h2>
            <div className="lp-planos">
              <article>
                <h3>Conta grátis</h3>
                <p className="lp-muted">Para quem é convidado a trabalhar numa obra.</p>
                <ul>
                  <li><Ic d={IC.visto} />Uma conta pessoal, com o seu email</li>
                  <li><Ic d={IC.visto} />Acesso aos projetos para onde é convidado</li>
                  <li><Ic d={IC.visto} />Todos os convites num só sítio</li>
                </ul>
                <a className="lp-btn lp-btn-sec" href={REGISTAR}>Criar conta grátis</a>
              </article>
              <article className="lp-plano-destaque">
                <span className="lp-selo">Para empresas</span>
                <h3>Subscrição</h3>
                <p className="lp-muted">Para quem gere obras e equipas.</p>
                <ul>
                  <li><Ic d={IC.visto} />Todas as funcionalidades desbloqueadas</li>
                  <li><Ic d={IC.visto} />Crie as suas obras, orçamentos e autos</li>
                  <li><Ic d={IC.visto} />Área de administrador: convide a equipa e decida o que cada um vê</li>
                </ul>
                <a className="lp-btn lp-btn-pri" href={REGISTAR}>Começar agora <Ic d={IC.seta} /></a>
              </article>
            </div>
          </div>
        </section>

        <section className="lp-confianca">
          <div className="lp-wrap">
            <h2>Os seus dados estão protegidos</h2>
            <div className="lp-conf-grelha">
              <div><Ic d={IC.ue} /><b>Na União Europeia</b><p>Servidores na UE e tratamento de acordo com o RGPD.</p></div>
              <div><Ic d={IC.cadeado} /><b>Cada um vê o que deve</b><p>As permissões são garantidas pela base de dados, não só pelo ecrã.</p></div>
              <div><Ic d={IC.exportar} /><b>Os dados são seus</b><p>Exporte tudo em Excel, PDF ou ZIP sempre que quiser.</p></div>
              <div><Ic d={IC.telemovel} /><b>Em qualquer lado</b><p>No escritório ou em obra, no computador ou no telemóvel.</p></div>
            </div>
          </div>
        </section>

        <section className="lp-sec" id="perguntas">
          <div className="lp-wrap lp-faq-wrap">
            <div>
              <p className="lp-eyebrow">Perguntas frequentes</p>
              <h2>Ainda com dúvidas?</h2>
              <p className="lp-muted">Veja a app a funcionar com obras de exemplo, sem criar conta.</p>
              <a className="lp-btn lp-btn-sec" href={DEMO}>Abrir a demonstração</a>
            </div>
            <div className="lp-faq">
              {PERGUNTAS.map(([q, r], i) => (
                <details key={q} open={i === 0}><summary>{q}</summary><p>{r}</p></details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-final">
          <div className="lp-wrap">
            <h2>A próxima obra pode correr melhor.</h2>
            <p>Crie a sua conta grátis em menos de um minuto. Quando quiser gerir as suas obras, subscreva e desbloqueie tudo.</p>
            <div className="lp-ctas lp-ctas-centro">
              <a className="lp-btn lp-btn-pri lp-btn-grande" href={REGISTAR}>Criar conta grátis <Ic d={IC.seta} /></a>
              <a className="lp-btn lp-btn-claro lp-btn-grande" href={ENTRAR}>Já tenho conta</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-rodape">
        <div className="lp-wrap lp-rodape-in">
          <span>© {new Date().getFullYear()} LPJ Sports · Construction Desk</span>
          <nav aria-label="Ligações do rodapé">
            <a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>
            <a href={ENTRAR}>Entrar</a>
            <a href={REGISTAR}>Criar conta</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

// Decide se quem chega vê a página inicial: só sem sessão guardada, sem ?entrar/?registar/?demo,
// sem rota da app (#obras…) e sem regresso de um link de email do Supabase.
export function mostrarInicio(): boolean {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("demo") || q.has("entrar") || q.has("registar") || q.has("code") || q.has("error")) return false;
    const h = location.hash || "";
    const seccoes = ["#funcionalidades", "#para-quem", "#como-funciona", "#planos", "#perguntas"];
    if (h.length > 1 && seccoes.indexOf(h) < 0) return false;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (/^sb-.+-auth-token$/.test(k)) return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}
