# Contrato de ativação site ↔ aplicativos Python

Este documento registra a comunicação entre o portal e os aplicativos Windows
(Python). **Nada aqui pode mudar sem atualizar os aplicativos.** A reconstrução
do site preservou todos os itens abaixo byte a byte: os arquivos
`app/api/ativar/route.js`, `app/api/revalidar/route.js`,
`app/api/licenses/validate/route.js`, `app/api/download/[productId]/route.js`,
`lib/license-crypto.js` e `lib/github-releases.js` não foram alterados.

## Endpoints

| Método | Rota | Uso |
|---|---|---|
| `POST` | `/api/ativar` | Primeira ativação de uma chave numa máquina |
| `POST` | `/api/revalidar` | Revalidação periódica de uma ativação existente |
| `POST` | `/api/licenses/validate` | Endpoint legado (tabela `machines`) |
| `GET` | `/api/download/<product-id>` | Redireciona para o instalador mais recente |

### `POST /api/ativar`

```json
{
  "app_id": "com.winportal.windowssoftware",
  "software": "ImageAnalyzer",
  "email": "cliente@empresa.com",
  "license_key": "WIN-XXXX-XXXX-XXXX-XXXX",
  "machine_id": "id-unico-da-maquina",
  "machine_name": "DESKTOP-01",
  "software_version": "1.0.0",
  "system_info": {}
}
```

Obrigatórios: `email`, `license_key`, `machine_id`, `software`. `app_id` é
opcional (padrão `com.winportal.windowssoftware`, ou `LICENSE_APP_ID`).

Regras, na ordem em que são verificadas:

1. `software` precisa casar com um produto (id, nome, prefixo ou alias,
   comparados sem acento, espaço ou caixa) → senão `INVALID_SOFTWARE` (403).
2. `app_id` precisa ser igual a `LICENSE_APP_ID` → senão `INVALID_APP_ID` (403).
3. A chave é localizada por `HMAC-SHA256(LICENSE_HMAC_SECRET, trim(upper(chave)))`
   em `licenses.license_key_hash` → senão `INVALID_LICENSE_KEY` (404).
4. O e-mail precisa ser o da licença (`customer_email` ou e-mail do perfil) →
   senão `INVALID_EMAIL` (403).
5. `LICENSE_APP_MISMATCH`, `LICENSE_PRODUCT_MISSING`, `SOFTWARE_MISMATCH` (403).
6. Status `revoked`/`blocked` → `LICENSE_REVOKED`; outro status não ativo →
   `INVALID_LICENSE_STATUS`; vencida → `LICENSE_EXPIRED` (todos HTTP 200).
7. Máquina nova com ativações `active` ≥ `max_machines` →
   `ACTIVATION_LIMIT_REACHED` (HTTP 200).
8. Sucesso: upsert em `activations` (por `license_id, machine_id`) e registro em
   `validation_logs`.

### `POST /api/revalidar`

```json
{
  "license_id": "uuid",
  "activation_id": "uuid",
  "software": "ImageAnalyzer",
  "email": "cliente@empresa.com",
  "machine_id": "id-unico-da-maquina",
  "software_version": "1.0.0",
  "system_info": {}
}
```

Erros adicionais: `INVALID_ACTIVATION` (404) se a ativação não existir mais,
`MACHINE_MISMATCH`, e `LICENSE_REVOKED` se a ativação não estiver `active`.

### Resposta de sucesso (ativar e revalidar)

```json
{
  "ok": true,
  "status": "ACTIVE",
  "message": "Licenca valida.",
  "license": {
    "license_id": "...", "activation_id": "...", "app_id": "...",
    "product_id": "image-analyzer", "software": "ImageAnalyzer",
    "email": "...", "license_key_sha256": "...", "machine_id": "...",
    "software_version": "...", "issued_at_utc": "...", "expires_at_utc": null,
    "last_validation_utc": "...", "last_server_validation_utc": "...",
    "status": "ACTIVE", "revoked": false, "revoked_at_utc": null,
    "offline_allowed": true, "offline_max_days": 30, "features": ["core"],
    "server_time_utc": "...", "valid_until_utc": "..."
  },
  "signature": "<Ed25519 base64 sobre o JSON canônico de license>"
}
```

O JSON canônico ordena as chaves recursivamente e não tem espaços
(`canonicalJson` em `lib/license-crypto.js`).

### Proteção da licença por computador (desde 18/12/2026)

Tudo abaixo é aditivo: programas antigos continuam funcionando sem mudança.

- `valid_until_utc` (assinado): até quando a licença vale no computador sem
  conferir no site = o menor entre agora + `offline_max_days` (30) e o fim da
  compra (`expires_at`). Sem offline permitido, vale só até agora. Com internet o
  programa renova a cada abertura. `server_time_utc` (assinado) é a hora do site,
  para o programa perceber relógio atrasado.
- Pedido de `ativar` e `revalidar` pode levar `legacy_machine_id` (o id antigo, só
  MachineGuid) e `machine_components` (`{ "guid", "board", "disk" }`, cada um
  SHA-256 hex). O site trata como o mesmo computador quando o `machine_id` é igual,
  quando a ativação ainda não tem peças salvas e o id antigo é o salvo, ou quando 2 das 3 peças batem sem a placa-mãe mudar (clone de disco em outra máquina não passa); então troca o
  `machine_id` salvo pelo novo e guarda as peças em `system_info.machine_components`.
- `ativar` registra cada recusa de chave ou e-mail em `validation_logs`
  (`result = 'DENIED'`). Com 10 recusas do mesmo IP em 15 minutos responde
  `TOO_MANY_ATTEMPTS` (HTTP 429). Computador com ativação `blocked` recebe
  `MACHINE_BLOCKED`.
- O cliente desvincula no máximo 3 computadores por licença a cada 30 dias em
  Minha conta (o ADM não tem limite).
- O ADM mostra "Uso suspeito das licenças": mesmo computador conferindo de 5 ou
  mais IPs em 7 dias, licenças com 3 ou mais computadores desvinculados em 30
  dias, e IPs com muitas recusas.

Regras em `lib/licenses/protecao.js`.

### Resposta de erro

```json
{ "ok": false, "status": "DENIED", "code": "INVALID_EMAIL", "message": "..." }
```

## Formato da chave

`WIN-XXXX-XXXX-XXXX-XXXX` (hex maiúsculo). O banco guarda somente o HMAC
(`license_key_hash`), os 4 últimos caracteres (`license_key_hint`) e a chave
cifrada com AES-256-GCM (`license_key_ciphertext`) para exibição ao cliente.
Licenças do ADM e da loja usam o mesmo gerador (`lib/licenses/issue.js`).

## Produtos

O `software` enviado pelo aplicativo é casado com `lib/products.js`. Os campos
`id`, `name`, `orderPrefix`, `releaseAsset` e `aliases` fazem parte do contrato
e não devem ser renomeados. O valor `software` devolvido no payload é sempre
`aliases[0]`.

| product_id | aliases[0] | Asset de release |
|---|---|---|
| image-analyzer | ImageAnalyzer | ImageAnalyzer.exe |
| pdf-analyzer | PDFAnalyzer | PDFAnalyzer.exe |
| firebird-analyzer | FirebirdAnalyzer | FirebirdAnalyzer.exe |
| mysql-analyzer | MySQLAnalyzer | MySQLAnalyzer.exe |
| sector-dbfb-repair | SectorDBFBRepair | SectorDBRepair.exe |
| dwg-cleaner | DWGCleaner | DWGCleaner.exe |
| rename-folder | RenameFolder | RenameFolder.exe |
| mdb-integrity | MDBIntegrity | MDBIntegrity.exe |
| empty-folder-cleaner | EmptyFolderCleaner | EmptyFolders.exe |
| complete-solution | SolucaoCompleta | SolucaoCompleta.exe |
| nexodvr | NexoDVR | NexoDVR.exe |
| nexovideo | NexoVideo | NexoVideo.exe |
| supercopy | SuperCopy | SuperCopy.exe |
| hexcompare | HexCompare | HexCompare.exe |
| gerador-de-listagem | GeradorListagem | GeradorListagem.exe |
| driveflow | DriveFlow | DriveFlow.exe |

Os seis últimos são os softwares padronizados (biblioteca `marca_ui`/`MarcaUi` dos
repositórios de identidade visual). Eles enviam `software` = id do produto, guardam a
licença em `%LOCALAPPDATA%\Nexotool\Licencas\<produto>.dat` e só existem com licença na
marca Nexotool.

## Variáveis de ambiente do contrato

`LICENSE_APP_ID`, `LICENSE_HMAC_SECRET`, `LICENSE_ENCRYPTION_KEY`,
`LICENSE_ED25519_PRIVATE_KEY_PEM` / `LICENSE_ED25519_PRIVATE_KEY_BASE64`.
Trocar qualquer uma invalida as chaves ou assinaturas já emitidas.

## Rotas de página mantidas

Links que podem estar dentro dos aplicativos ou de e-mails já enviados continuam
válidos: `/pt`, `/pt/solucoes/<product-id>`, `/pt/login`, `/pt/cadastro`,
`/pt/dashboard`, `/pt/esqueci-senha`, `/pt/trocar-senha`, `/ADM`. Os
endereços `/en/...` redirecionam para o equivalente em `/pt/...`.
