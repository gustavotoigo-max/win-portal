import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/site/Icon";
import ThemeSwitcher from "@/components/site/ThemeSwitcher";
import UserMenu from "@/components/site/UserMenu";
import { getProductPagesByCategory } from "@/lib/product-pages";
import { getPriceMap } from "@/lib/prices";

// Logotipo Nexotool: símbolo vetorial plano e o nome em texto, no mesmo peso
// visual da interface. A arte original (com brilho) fica em brand/nexo-brand-v1.
export function Brand({ priority = false }) {
  return (
    <Link className="brand" href="/pt" aria-label="Nexotool, página inicial">
      <Image
        className="brand-symbol"
        src="/brand/nexotool-symbol.svg"
        alt=""
        width={30}
        height={30}
        priority={priority}
        unoptimized
      />
      <span className="brand-name" aria-hidden="true">
        Nexo<span className="brand-name-accent">tool</span>
      </span>
    </Link>
  );
}

// Cabecalho estatico: o estado de login e resolvido no cliente (UserMenu),
// assim as paginas publicas podem ser servidas como HTML estatico.
export default async function SiteHeader() {
  const groups = getProductPagesByCategory();
  const prices = await getPriceMap();
  const priceLabel = (id) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((prices.get(id)?.price_cents || 0) / 100);

  return (
    <header className="site-header">
      <div className="container header-row">
        <Brand priority />

        <nav className="main-nav" aria-label="Navegação principal">
          <div className="mega">
            <Link className="nav-link mega-trigger" href="/pt/solucoes">
              Produtos
              <svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </Link>
            <div className="mega-panel">
              {groups.map((group) => (
                <div className="mega-group" key={group.key}>
                  <p className="mega-title">{group.title}</p>
                  {group.products.map((product) => (
                    <Link className="mega-item" href={product.pagePath} key={product.id}>
                      <span className="mega-icon"><Image src={product.iconImage} alt="" width={80} height={80} unoptimized /></span>
                      <span>
                        <strong>{product.title}</strong>
                        <small>{priceLabel(product.id)}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <Link className="nav-link" href="/pt#como-funciona">Como funciona</Link>
          <Link className="nav-link" href="/pt#perguntas">Dúvidas</Link>
        </nav>

        <div className="header-actions">
          <ThemeSwitcher className="hide-sm" />
          <UserMenu />
          <details className="mobile-nav">
            <summary aria-label="Abrir menu"><Icon name="menu" /></summary>
            <div className="mobile-nav-panel">
              <Link href="/pt/solucoes">Todos os produtos</Link>
              {groups.flatMap((group) => group.products).map((product) => (
                <Link href={product.pagePath} key={product.id}>{product.title}</Link>
              ))}
              <Link href="/pt#como-funciona">Como funciona</Link>
              <Link href="/pt#perguntas">Dúvidas</Link>
              <Link href="/pt/dashboard">Minha conta</Link>
              <div className="mobile-nav-theme">
                <span>Tema</span>
                <ThemeSwitcher variant="full" />
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
