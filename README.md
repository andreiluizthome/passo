# PASSO

App de celular para a própria pessoa acompanhar o tratamento do uso de álcool e outras drogas, com meta de parar ou de usar menos.

Primeira versão: só Android. O app de iPhone usa o mesmo código e sai depois. Não há versão web.

## Princípios técnicos

- **Tudo fica no aparelho.** Sem servidor, sem login, sem conta. Nada é enviado para a internet sem um toque do paciente.
- **Banco criptografado.** SQLite com SQLCipher; a chave de 256 bits fica no Keystore (Android) / Keychain (iOS) via `expo-secure-store`.
- **Sem backup automático na nuvem.** `android.allowBackup` está desligado; a cópia de segurança será um arquivo que o paciente salva por conta própria.
- **Só maiores de 18 anos.** Confirmado no primeiro uso.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `src/app/` | Telas (Expo Router): `boas-vindas`, `index` (início), `configuracoes` |
| `src/domain/` | Regras sem dependência de tela ou banco, com testes |
| `src/db/` | Chave, migrações do banco e consultas |
| `src/state/` | Perfil do paciente e trava do app |
| `src/components/` | Componentes visuais reutilizados |

## Comandos

```bash
npm install
npm test            # testes
npm run typecheck   # checagem de tipos
npm run lint
```

O banco criptografado não roda no Expo Go. Para testar no celular é preciso um build de desenvolvimento ou de teste:

```bash
npx eas-cli@latest build --profile preview --platform android   # gera um APK para instalar
```

Plano técnico completo: https://claude.ai/artifact/CMsExLhY1TU4U3rG2Kiyqo
