import Link from "next/link";
import DownloadNotice from "@/components/site/DownloadNotice";
import Icon from "@/components/site/Icon";
import ProductIcon from "@/components/site/ProductIcon";
import PageShell from "@/components/site/PageShell";
import { getLatestProductRelease } from "@/lib/github-releases";
import { getPricedProductPage } from "@/lib/prices";

export const revalidate = 300;

export const metadata = {
  title: "FbRecovery",
  description: "Seu banco Firebird não abre? Análise rápida e segura para qualquer versão do Firebird e um banco pronto para o sistema voltar a funcionar."
};

const steps = [
  ["Crie sua conta e ative a licença", "Cadastre-se no site e conclua a compra com o seu cupom. A licença aparece em Minha conta."],
  ["Baixe e instale", "O instalador baixa direto desta página. Windows 10 ou 11, 64 bits."],
  ["Ative com e-mail e chave", "Ao abrir o programa pela primeira vez, informe o e-mail da sua conta e a chave que aparece em Minha conta."],
  ["Abra o banco e recupere", "Escolha o arquivo .fdb. Em minutos você vê o diagnóstico e recebe o banco novo e o relatório na pasta que escolher."]
];

const faq = [
  ["O arquivo original é alterado?", "Nunca. O programa só lê o arquivo; o banco recuperado é sempre um arquivo novo."],
  ["Meus arquivos saem do meu computador?", "Não. A análise e a recuperação rodam no seu computador; o banco não é enviado para lugar nenhum."],
  ["Preciso de internet?", "Só para ativar a licença e para o programa conferi-la de vez em quando. Sem internet, ele continua liberado por até 30 dias."],
  ["Quais versões do Firebird?", "Todas as versões em uso: do Firebird 1.5 ao 5.0. O programa identifica a versão sozinho."],
  ["Quanto tempo leva?", "A análise sai em minutos. A recuperação depende do tamanho do banco, e você acompanha o andamento na tela."],
  ["Posso usar em outro computador?", "Cada licença vale para 1 computador por vez. Em Minha conta você libera o computador antigo para usar em outro."]
];

function formatSize(bytes) {
  if (!bytes) return null;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

export default async function FbRecoveryPage() {
  const product = await getPricedProductPage("fbrecovery");
  const release = await getLatestProductRelease(product);
  const publishedAt = release?.publishedAt
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(release.publishedAt))
    : null;

  return (
    <PageShell>
      <section className="page-hero product-hero">
        <div className="container product-hero-grid">
          <div>
            <span className="eyebrow">Bancos Firebird</span>
            <div className="product-title">
              <ProductIcon product={product} size="lg" />
              <div>
                <h1>{product.title}</h1>
                <p className="lead-dark">{product.tagline}</p>
              </div>
            </div>
            <p className="product-description">{product.description}</p>

            <div className="release-line">
              {release ? (
                <>
                  <span className="dot dot-ok" />
                  <span>Versão {release.version}{publishedAt ? `, publicada em ${publishedAt}` : ""}</span>
                </>
              ) : (
                <>
                  <span className="dot" />
                  <span>Instalador em preparação</span>
                </>
              )}
            </div>
          </div>

          <aside className="buy-box">
            <span className="buy-label">Licença</span>
            <strong className="buy-price">{product.priceLabel}</strong>
            <span className="buy-sub">Licença para 1 computador</span>
            <Link className="btn btn-primary btn-lg btn-block" href={`/pt/comprar/${product.id}`}>
              <Icon name="cart" size={18} /> Ativar licença
            </Link>
            <DownloadNotice />
            <a className="btn btn-ghost btn-block" href={product.downloadUrl} download>
              <Icon name="download" size={18} /> Baixar instalador
              {release?.size ? <small className="muted-inline">{formatSize(release.size)}</small> : null}
            </a>
            <ul className="included">
              {product.included.map((item) => (
                <li key={item}><Icon name="check" size={16} /> {item}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Recursos</span>
            <h2>Do banco parado ao sistema funcionando</h2>
          </div>
          <div className="feature-grid">
            {product.features.map(([title, text]) => (
              <article className="feature" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-muted">
        <div className="container split split-even">
          <div>
            <span className="eyebrow">Indicado para</span>
            <h2>Quando usar</h2>
            <ul className="check-list">
              {product.useCases.map((item) => (
                <li key={item}><Icon name="check" size={18} /> {item}</li>
              ))}
            </ul>
          </div>
          <div className="activation-card">
            <span className="eyebrow">Como começar</span>
            <h3>Da conta à recuperação</h3>
            <ol className="mini-steps">
              {steps.map(([title, text]) => (
                <li key={title}><strong>{title}.</strong> {text}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="section" id="perguntas">
        <div className="container narrow">
          <div className="section-head center">
            <span className="eyebrow">Dúvidas</span>
            <h2>Perguntas frequentes</h2>
          </div>
          <div className="faq">
            {faq.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="container">
        <div className="cta-band">
          <h2>Tem um banco Firebird que não abre?</h2>
          <p>Descubra em minutos o que aconteceu e coloque o sistema do seu cliente para funcionar de novo.</p>
          <div className="hero-actions center">
            <Link className="btn btn-primary btn-lg" href={`/pt/comprar/${product.id}`}>Ativar licença</Link>
            <a className="btn btn-outline-light btn-lg" href={product.downloadUrl} download>Baixar instalador</a>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
