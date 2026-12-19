# Nexotool (site win-portal)

Site nexotool.com.br em Next.js na Vercel, com banco Neon. Vende os softwares do Gustavo, emite as licenças e serve as
atualizações da versão **Nexotool** de cada um. Leia `README.md`, `RELEASES.md` e `docs/CONTRATO-ATIVACAO.md` conforme
a tarefa.

## Regras deste repositório
- **Contrato com os programas**: `/api/ativar`, `/api/revalidar` e `/api/atualizacoes/<Executavel>` são usados por
  programas já instalados nos clientes. Nunca mude o formato da resposta, a chave Ed25519 nem o `machine_id` de forma
  incompatível: mudança só aditiva e conferida com `marca_ui/licenca.py` e `MarcaUi.WinForms/Nucleo/Licenca` dos
  repositórios de identidade.
- **Prazo sem internet**: `validadeLocal()` em `lib/license-crypto.js` = o menor entre agora + 30 dias e o fim da
  compra. Regras anti-abuso (recusas por IP, limite de desvincular, alertas, troca de peça do computador) em
  `lib/licenses/protecao.js`.
- **Catálogo**: `lib/products.js`. O `id` do produto é o mesmo no programa, aqui e no banco; não renomeie ids,
  aliases, prefixos nem `releaseAsset`. Licenças saem só por cupom (ADM → Cupons); o pagamento online está desligado
  (`PAGAMENTO_ONLINE_ATIVO`).
- **Releases**: cada programa publica aqui `<produto>-vX.Y.Z` com `<Exe>.exe` e `<Exe>-Setup.exe` pelo workflow do
  próprio repositório (segredo `WIN_PORTAL_RELEASES_TOKEN` de lá). Não crie nem apague releases à mão sem pedido.
  Só a marca Nexotool vem para cá; a Datarestore nunca é publicada neste repositório (ele é público).
- **NPAPcore desligado** (decisão de 17/12/2026): todos os programas ativam com e-mail e chave; nenhum produto usa
  `server: true`. A seção do README sobre login pelo navegador é histórica.
- Links que o usuário abre no navegador usam `https://www.nexotool.com.br` (o login não funciona em
  `win-portal.vercel.app`).
- Nunca grave segredos, senhas ou tokens no repositório.

## Padrão dos softwares Nexotool e Datarestore (vale para qualquer agente de IA)

Decisões do Gustavo (16 a 19/12/2026), conferidas no código. Siga sem perguntar; mude só com pedido explícito dele.
O mesmo bloco está no CLAUDE.md de todos os repositórios; detalhes em `padrao/PADRAO-DE-JANELA.md` dos repositórios
`identidade-visual-nexo` e `datarestore-identidade-visual`.

**Duas marcas, um código.** Todo software tem duas versões que fazem exatamente a mesma coisa: **Nexotool** (vendida
no site nexotool.com.br, repositório `win-portal`) e **Datarestore** (uso interno, fora do site; escreve-se
"Datarestore", uma palavra). A marca é escolhida só na compilação (`MARCA` / `-p:Marca=nexotool|datarestore`), nunca
por arquivo ou opção que o usuário possa trocar. Toda mudança precisa funcionar e ser conferida nas duas marcas.

**Publicação.** Ao compilar ou publicar uma versão, gere e publique **as duas marcas**, sem perguntar e nunca só uma.
As duas se atualizam sozinhas: a Nexotool pelo manifesto assinado do site (`/api/atualizacoes/<Executavel>`, release
`<produto>-vX.Y.Z` no `win-portal`); a Datarestore pelos releases `vX.Y.Z` do repositório do próprio app ou do seu
`*-download`. Não suba versão sem que o Gustavo tenha pedido a mudança. No fim, passe a ele os links das duas.

**Licença (só na Nexotool; a Datarestore abre livre).**
- Ativação com o e-mail da conta do site e a chave `WIN-XXXX-XXXX-XXXX-XXXX` (Minha conta), por `POST /api/ativar` e
  `POST /api/revalidar` (contrato em `win-portal/docs/CONTRATO-ATIVACAO.md`). O servidor NPAPcore está desligado:
  nada de login pelo navegador nem de servidor próprio.
- A resposta vem assinada (Ed25519, chave pública do site) e é conferida no programa; fica cifrada (DPAPI) em
  `%LOCALAPPDATA%\Nexotool\Licencas\<produto>.dat`.
- O computador é identificado por três peças (SHA-256 de MachineGuid, UUID da placa-mãe e série do disco do sistema),
  com o id antigo (só MachineGuid) enviado como legado para o site migrar. Python e C# geram o mesmo id.
- Sem internet, vale até `valid_until_utc`, assinado pelo site: até 30 dias desde a última conferência, renovando
  sozinho, e nunca depois do fim da compra. O programa guarda o maior horário já visto e pede internet se o relógio voltar.
- Use sempre a biblioteca do padrão; nunca escreva licença própria nem afrouxe a conferência. Python:
  `janela.exigir_licenca("<produto>")` e, antes de cada ação importante, `if not janela.confirmar_licenca(): return`.
  C#: `janela.ExigirLicenca("<produto>")` e `if (!janela.ConfirmarLicenca()) return;` (em janela WinForms própria,
  `MarcaUi.PainelLicenca` e `licenca.Confirmar()`). A ativação é sempre um cartão dentro da janela principal;
  **nunca uma janela de ativação separada**.
- O id do produto é o mesmo no app, em `win-portal/lib/products.js` e no banco do site. Links de páginas abertas no
  navegador usam `https://www.nexotool.com.br` (o login não funciona em `win-portal.vercel.app`); a API continua em
  `win-portal.vercel.app`.

**Proteção da versão Nexotool.** Apps Python são compilados com **Nuitka** (a Datarestore segue com PyInstaller);
apps C# passam pelo **Obfuscar** (`padrao/csharp/ofuscar.ps1`, só nas DLLs já listadas no build, com a API pública
mantida). Não tire essas etapas. Classes lidas por reflexão, JSON ou XAML não podem ser ofuscadas.

**Janela padrão (igual à do HexCompare).** Toda tela usa a biblioteca do padrão: `marca_ui` (PyQt5/PySide6),
`MarcaUi.WinForms` ou `MarcaUi.Wpf`. É uma **cópia** da pasta `padrao/` dos repositórios de identidade, não submódulo.
Janela sem a barra do Windows, abre em 1200 × 800 (mínimo 960 × 640), cabeçalho 48, linha de destaque 2, rodapé 32,
menu lateral 232, cartões na ordem Entrada → Progresso → Resultados, faixa de atualização. Cores, fontes e raios só
de `padrao-janela.json`; nunca cor ou fonte fixa no código. Para mudar a biblioteca, mude primeiro nos dois
repositórios de identidade (a pasta `padrao/` é idêntica nos dois) e depois copie para todos os apps. Confira as telas
nas duas marcas, tema claro e escuro (capturas do CI).

**Segurança.** Nunca grave segredos, senhas ou tokens no repositório nem na documentação. O código-fonte de
recuperação (FbRecovery, SQL Recovery e os demais repositórios privados) nunca vai para repositório público.

**Com o Gustavo.** Sempre em português; ele não programa, então explique o resultado, não o código. Abra PRs como
rascunho e, a cada etapa, diga claramente quais PRs ele pode mesclar e em que ordem.
