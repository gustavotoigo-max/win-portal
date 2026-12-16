# Releases dos aplicativos

O Nexotool usa GitHub Releases ou URLs diretas para downloads.
Para nao ocupar espaco do banco de dados, salve os executaveis em object
storage ou releases, nunca em tabelas Postgres.

O site consulta primeiro os assets publicados no GitHub Releases. Cada
aplicativo tem sua propria sequencia SemVer e sua propria tag:

```text
<product-id>-v<major>.<minor>.<patch>
```

Exemplo:

```text
image-analyzer-v1.2.0
```

O site consulta releases publicados, ignora drafts e prereleases, localiza a
tag mais recente do produto e exige o asset com o nome exato da tabela abaixo.

| Produto | Tag | Asset esperado |
|---|---|---|
| Image Analyzer | `image-analyzer-vX.Y.Z` | `ImageAnalyzer.exe` |
| PDF Analyzer | `pdf-analyzer-vX.Y.Z` | `PDFAnalyzer.exe` |
| Firebird Analyzer | `firebird-analyzer-vX.Y.Z` | `FirebirdAnalyzer.exe` |
| MySQL Analyzer | `mysql-analyzer-vX.Y.Z` | `MySQLAnalyzer.exe` |
| Sector DBFB Repair | `sector-dbfb-repair-vX.Y.Z` | `SectorDBRepair.exe` |
| DWG Cleaner | `dwg-cleaner-vX.Y.Z` | `DWGCleaner.exe` |
| Nexo SQL Recovery | `sqlrecovery-vX.Y.Z` | `NexoSqlRecovery-Setup.exe` |
| Rename Folder | `rename-folder-vX.Y.Z` | `RenameFolder.exe` |
| MDB Integrity | `mdb-integrity-vX.Y.Z` | `MDBIntegrity.exe` |
| Empty Folder Cleaner | `empty-folder-cleaner-vX.Y.Z` | `EmptyFolders.exe` |
| Solucao Completa | `complete-solution-vX.Y.Z` | `OfficeCleaner.exe` |
| NexoDVR | `nexodvr-vX.Y.Z` | `NexoDVR-Setup.exe` (programa em pasta: só instalador) |
| NexoVideo | `nexovideo-vX.Y.Z` | `NexoVideo-Setup.exe` e `NexoVideo.exe` |
| SuperCopy | `supercopy-vX.Y.Z` | `SuperCopy-Setup.exe` e `SuperCopy.exe` |
| HexCompare | `hexcompare-vX.Y.Z` | `HexCompare-Setup.exe` e `HexCompare.exe` |
| Gerador de Listagem | `gerador-de-listagem-vX.Y.Z` | `GeradorListagem-Setup.exe` (programa em pasta: só instalador) |
| DriveFlow | `driveflow-vX.Y.Z` | `DriveFlow-Setup.exe` (programa em pasta: só instalador) |

Os seis últimos são publicados só na marca Nexotool (a versão Datarestore de cada um
atualiza pelo próprio repositório). A atualização automática exige os dois arquivos, exceto nos programas em pasta, que só têm instalador.

## Primeiro uso

Instale o GitHub CLI e autentique a conta que pode publicar no repositorio:

```powershell
gh auth login -h github.com
gh auth status
```

## Publicar

Primeiro execute o `build.bat` do aplicativo. Depois, na pasta `win-portal`,
execute:

```bat
publish-release.bat image-analyzer 1.2.0 "Correcoes e melhorias da versao 1.2.0"
```

O publicador:

1. valida o `product-id` e o SemVer;
2. encontra o `.exe` na pasta `aplicativos/<produto>/dist`;
3. mostra tag, arquivo e tamanho para confirmacao;
4. cria a tag e o GitHub Release;
5. envia o `.exe` como asset.

Para publicacao nao interativa, acrescente `-Yes`. Para uma versao de teste,
use `-Prerelease`; prereleases nao substituem o download publico no site.
Use `-DryRun` para validar o produto, a versao e o caminho do executavel sem
criar nada no GitHub.

## Atualizacao no site

O site mostra a versao e a data do release na pagina do produto. O endpoint
`/api/download/<product-id>` redireciona para o `browser_download_url` do instalador
(`<Exe>-Setup.exe`, ou o `<Exe>.exe` avulso em releases antigos) no GitHub. Esse link
responde como anexo, entao o navegador baixa o arquivo direto, sem abrir o GitHub. O cache padrao do GitHub e de cinco minutos, configuravel por
`GITHUB_RELEASES_CACHE_SECONDS`.

Se o GitHub estiver indisponivel ou ainda nao houver release valido, o site usa
as antigas variaveis `DOWNLOAD_URL_*` e `DOWNLOAD_BASE_URL`. Sem nenhuma delas, o
visitante volta para a pagina do produto com o aviso de download indisponivel.
