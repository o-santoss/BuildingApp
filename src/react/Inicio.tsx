import { useState } from "react";
import "./inicio.css";

// Página inicial (marketing), mostrada a quem chega sem sessão iniciada.
// "Entrar" e "Criar conta" levam à app com ?entrar / ?registar.
const ENTRAR = "?entrar";
const REGISTAR = "?registar";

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
  ["Preciso de instalar alguma coisa?", "Não. A Locqui abre no browser, no computador, no tablet ou no telemóvel. Basta entrar com o seu email."],
  ["Posso experimentar antes de decidir?", "Sim. Crie uma conta grátis com o seu email e experimente a app antes de subscrever."],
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

const FUNCS: [string, string, string][] = [
  [IC.obra, "Obras", "Ficha de cada obra com cliente, equipa, estado e prazos. Tudo o que é da obra fica dentro da obra."],
  [IC.auto, "Autos de medição", "Do orçamento ao auto em minutos, com retenção e aprovação do cliente registada."],
  [IC.custo, "Custos e margem", "Registe custos à medida que acontecem e veja a margem de cada obra sem esperar pelo fim do mês."],
  [IC.desenho, "Desenhos e vistos", "Revisões organizadas, só a versão em vigor em obra, e cada visto fica registado."],
  [IC.foto, "Diário e fotografias", "O que aconteceu em cada dia, com fotografias, pronto a consultar mais tarde."],
  [IC.tarefa, "Tarefas e planeamento", "Quem faz o quê e até quando, com avisos quando algo precisa de atenção."],
];

// Vídeos curtos do topo (gerados para a Locqui a 18/12/2026). Vão alternando; se um vídeo não carregar, fica a fotografia.
// Por agora vêm diretamente da vidIQ; quando os ficheiros estiverem em public/inicio/, basta trocar os endereços.
const VIDEOS = [
  "https://videogen.vidiq.com/ac70c402-ecec-4849-bc1a-01ea5721a217/76de5abc-4602-468e-bfed-9bf0a4e2cacd_ai-proxy:minimax:MiniMax-H3-Lite:475445165093079_bd5df9a5-99c7-4a79-8c79-72e94f03ce15.mp4",
  "https://videogen.vidiq.com/ac70c402-ecec-4849-bc1a-01ea5721a217/a61b7e4b-becf-4fcc-a881-2454265c14c2_minimax-475445210112216_daac322a-50be-423f-9220-aaea4eac89e9.mp4",
  "https://videogen.vidiq.com/ac70c402-ecec-4849-bc1a-01ea5721a217/da58b0dd-85b8-48c1-a971-5ecbbeefff75_minimax-475445328298194_3ea89033-c4f2-4667-903e-1edd7dd43fcb.mp4",
];
function HeroVideo({ inicio, foto, alt }: { inicio: number; foto: string; alt: string }) {
  const [i, setI] = useState(inicio);
  const [falhou, setFalhou] = useState(false);
  const parado = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (falhou || parado) return <img src={foto} alt={alt} />;
  return (
    <video key={i} src={VIDEOS[i % VIDEOS.length]} poster={foto} autoPlay muted playsInline preload="metadata" aria-label={alt}
      onEnded={() => setI(i + 1)} onError={() => setFalhou(true)} />
  );
}

// Pontos por baixo de cada carrossel (funcionalidades e perfis).
function Pontos({ n, i, ir, rotulo }: { n: number; i: number; ir: (k: number) => void; rotulo: string }) {
  return (
    <div className="lp-pontos" role="tablist" aria-label={rotulo}>
      {Array.from({ length: n }, (_, k) => (
        <button key={k} type="button" role="tab" aria-selected={k === i} aria-label={rotulo + " " + (k + 1) + " de " + n} className={k === i ? "on" : ""} onClick={() => ir(k)} />
      ))}
    </div>
  );
}

// Página inicial segundo o esboço «A mesma visão, do projeto à obra, num clique» (18/12/2026).
// As fotografias e o logótipo vêm do esboço; os ecrãs dentro dos aparelhos são capturas reais da app (dados de exemplo).
export default function Inicio() {
  const [f, setF] = useState(1);
  const [pi, setPi] = useState(0);
  const p = PERFIS[pi];
  const fn = FUNCS[f];
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-nav-in">
          <a className="lp-marca" href="./" aria-label="Locqui, página inicial"><img src="/inicio/locqui-marca.png" alt="Locqui" /></a>
          <nav className="lp-links" aria-label="Secções">
            <a href="#funcionalidades">Funcionalidades</a>
            <a href="#para-quem">Para quem</a>
            <a href="#planos">Planos</a>
            <a href="#perguntas">Perguntas</a>
          </nav>
          <div className="lp-nav-acoes">
            <a className="lp-entrar" href={ENTRAR}>Entrar</a>
            <a className="lp-btn lp-btn-pri lp-btn-peq" href={REGISTAR}>Crie a sua conta</a>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-foto"><HeroVideo inicio={0} foto="/inicio/hero-projeto.jpg" alt="Pessoas a trabalhar num projeto e numa obra" /></div>
          <div className="lp-hero-foto"><HeroVideo inicio={1} foto="/inicio/hero-obra.jpg" alt="Equipa numa obra" /></div>
          <div className="lp-hero-txt">
            <p className="lp-eyebrow">Gestão de projetos e obras</p>
            <h1>A mesma visão<br />do projeto à obra<br />num clique</h1>
            <p className="lp-lead">Uma app para todos. Toda a comunicação e gestão num só sítio, do projeto à obra.</p>
            <a className="lp-btn lp-btn-pri lp-btn-largo" href={REGISTAR}>Crie a sua conta</a>
            <a className="lp-btn lp-btn-sec lp-btn-largo" href={ENTRAR}>Entrar</a>
          </div>
        </section>

        <section className="lp-escuro" id="funcionalidades">
          <div className="lp-wrap">
            <h2 className="lp-tit">Ainda gere obras entre Excel,<br />WhatsApp e papéis?</h2>
            <p className="lp-sub">Tudo o que a obra precisa,<br />ligado entre si</p>
            <div className="lp-duas">
              <div className="lp-func">
                <article className="lp-cartao" aria-live="polite">
                  <div className="lp-cartao-cab"><span className="lp-func-ic"><Ic d={fn[0]} /></span><h3>{fn[1]}</h3></div>
                  <p>{fn[2]}</p>
                </article>
                <Pontos n={FUNCS.length} i={f} ir={setF} rotulo="Funcionalidade" />
                <p className="lp-nota">Obras, autos de medição, custos e desenhos num só sítio. A equipa toda na mesma página, e cada pessoa vê só o que precisa.</p>
              </div>
              <div className="lp-tablet"><img src="/inicio/app-tablet.jpg" alt="Ecrã da Locqui num tablet, com dados de exemplo" loading="lazy" /></div>
            </div>
          </div>
        </section>

        <section className="lp-escuro lp-escuro-2" id="para-quem">
          <div className="lp-wrap">
            <h2 className="lp-tit lp-tit-esq">Uma ferramenta, várias linguagens</h2>
            <div className="lp-duas lp-duas-inv">
              <div className="lp-aparelhos">
                <div className="lp-portatil"><img src="/inicio/app-computador.jpg" alt="Ecrã da Locqui no computador, com dados de exemplo" loading="lazy" /></div>
                <div className="lp-telemovel"><img src="/inicio/app-telemovel.jpg" alt="Ecrã da Locqui no telemóvel, com dados de exemplo" loading="lazy" /></div>
              </div>
              <div className="lp-perfil" aria-live="polite">
                <p className="lp-perfil-nome">{p.nome}</p>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <a className="lp-btn lp-btn-pri" href={REGISTAR}>Começar como {p.nome.toLowerCase()}</a>
                <Pontos n={PERFIS.length} i={pi} ir={setPi} rotulo="Perfil" />
              </div>
            </div>
          </div>
        </section>

        <section className="lp-escuro lp-passos-sec" id="como-funciona">
          <div className="lp-wrap">
            <h2 className="lp-tit">A trabalhar em três passos</h2>
            <ol className="lp-passos">
              <li><b>1</b><h3>Crie a sua conta grátis</h3><p>Só precisa de um email. Já pode entrar nos projetos para onde o convidarem.</p></li>
              <li><b>2</b><h3>Subscreva e crie a primeira obra</h3><p>Com a subscrição passa a administrador da sua empresa e desbloqueia tudo.</p></li>
              <li><b>3</b><h3>Convide a equipa</h3><p>Cada pessoa entra com o seu perfil e vê só o que lhe diz respeito.</p></li>
            </ol>
            <div className="lp-centro"><a className="lp-btn lp-btn-pri lp-btn-grande" href={REGISTAR}>Começar grátis</a></div>
          </div>
        </section>

        <section className="lp-confianca" aria-label="Os seus dados estão protegidos">
          <div className="lp-wrap lp-conf-grelha">
            <div><b>Na União Europeia</b><p>Servidores na UE e tratamento de acordo com o RGPD.</p></div>
            <div><b>Cada um vê o que deve</b><p>As permissões são garantidas pela base de dados, não só pelo ecrã.</p></div>
            <div><b>Os dados são seus</b><p>Exporte tudo em Excel, PDF ou ZIP sempre que quiser.</p></div>
            <div><b>Em qualquer lado</b><p>No escritório ou em obra, no computador ou no telemóvel.</p></div>
          </div>
        </section>

        <section className="lp-planos-sec" id="planos">
          <div className="lp-wrap">
            <div className="lp-painel">
              <h2>Os nossos planos</h2>
              <p className="lp-painel-sub">Comece grátis. Subscreva quando precisar de mais.</p>
              <div className="lp-planos">
                <article>
                  <h3>Conta grátis</h3>
                  <p>Para quem é convidado a trabalhar numa obra.</p>
                  <ul>
                    <li>Uma conta pessoal, com o seu email</li>
                    <li>Acesso aos projetos para onde é convidado</li>
                    <li>Todos os convites num só sítio</li>
                  </ul>
                  <a className="lp-btn lp-btn-claro" href={REGISTAR}>Criar conta grátis</a>
                </article>
                <article>
                  <h3>Subscrição</h3>
                  <p>Para quem gere obras e equipas.</p>
                  <ul>
                    <li>Todas as funcionalidades desbloqueadas</li>
                    <li>Crie as suas obras, orçamentos e autos</li>
                    <li>Convide a equipa e decida o que cada um vê</li>
                  </ul>
                  <a className="lp-btn lp-btn-pri" href={REGISTAR}>Começar agora</a>
                </article>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-faq-sec" id="perguntas">
          <div className="lp-wrap lp-faq-wrap">
            <div>
              <h2 className="lp-tit lp-tit-esq lp-tit-escuro">Ainda com dúvidas?</h2>
              <p className="lp-muted">Crie uma conta grátis e experimente a app com o seu email.</p>
            </div>
            <div className="lp-faq">
              {PERGUNTAS.map(([q, r], i) => (
                <details key={q} open={i === 0}><summary>{q}</summary><p>{r}</p></details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-rodape">
        <div className="lp-wrap lp-rodape-in">
          <span>© {new Date().getFullYear()} Locqui</span>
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

// Decide se quem chega vê a página inicial: só sem sessão guardada, sem ?entrar/?registar,
// sem rota da app (#obras…) e sem regresso de um link de email do Supabase.
export function mostrarInicio(): boolean {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("entrar") || q.has("registar") || q.has("conta-registada") || q.has("code") || q.has("error")) return false;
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
