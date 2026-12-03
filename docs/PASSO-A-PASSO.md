# Passo a passo: o que você precisa fazer

Tudo aqui é gratuito: Firebase no plano **Spark** (sem cartão), skill **Alexa-hosted** (cota grátis), modo livre usando o **seu plano do Claude** (sem chave de API), GitHub privado. O agente já está instalado e inicia junto com o Windows (tarefa `AlexaPC-Agente`, ~60–70 MB de RAM, CPU praticamente zero ocioso).

Tempo total estimado: 30–40 min.

---

## Parte 1: Extensão no Brave (5 min)

1. No Brave, abra `brave://extensions`.
2. Ligue **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e escolha a pasta `C:\Users\Gabriel\Documents\alexa-pc\extension`.
4. A página de opções "Alexa PC" abre sozinha. Para pegar porta e token, rode no PowerShell:
   ```powershell
   cd C:\Users\Gabriel\Documents\alexa-pc\agent; npm run configurar
   ```
5. Cole **Porta** e **Token** na página de opções e clique **Salvar**. O status deve virar **Conectado ao agente** (verde).
6. Teste: abra um vídeo no YouTube, volte nas opções (ícone da extensão) e use os botões **-10 s / Play/Pause / Vol +**.

> Se a extensão não aparecer na barra, clique no ícone de quebra-cabeça e fixe "Alexa PC".

---

## Parte 2: Login do Claude para o modo livre (5 min)

O agente já encontra sozinho o Claude Code que vem com o app Claude Desktop. Ele só precisa de um login próprio que não expire. Usamos o **token do seu plano** (assinatura), que não gera cobrança por API.

1. No PowerShell, rode (abre o navegador para você entrar na sua conta Claude):
   ```powershell
   & (Get-ChildItem "$env:LOCALAPPDATA\Claude-Data\*\claude-code\*\*\claude.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName setup-token
   ```
2. Entre com a sua conta Claude (a mesma do plano) e autorize.
3. O terminal mostra um token que começa com `sk-ant-oat01-`. Copie-o.
4. Abra o arquivo de configuração do agente:
   ```powershell
   notepad C:\Users\Gabriel\Documents\alexa-pc\agent\.env
   ```
   Cole o token na linha `CLAUDE_CODE_OAUTH_TOKEN=` (sem espaços nem aspas) e salve.
5. Reinicie o agente:
   ```powershell
   Stop-ScheduledTask AlexaPC-Agente; Start-ScheduledTask AlexaPC-Agente
   ```
6. Teste com um vídeo aberto:
   ```powershell
   cd C:\Users\Gabriel\Documents\alexa-pc\agent; npm run enviar -- livre "volta dez segundos e pausa"
   ```

Custos: o modo livre consome o limite de uso do seu plano, como qualquer conversa. Para garantir que nunca haja cobrança extra, se em claude.ai → **Configurações → Uso** existir a opção de **uso extra pago**, deixe-a desligada. O agente remove qualquer `ANTHROPIC_API_KEY` do ambiente do Claude, então nunca usa cobrança por API.

---

## Parte 3: Firebase (10 min). Sim, precisa criar o projeto.

O Firebase é a "caixa de correio" entre a Alexa (na nuvem da Amazon) e o seu PC.

### 3.1 Criar o projeto
1. Acesse **console.firebase.google.com** e entre com sua conta Google.
2. Clique **Criar um projeto** (ou "Começar com um projeto do Firebase").
3. Nome: `alexa-pc` → aceite os termos → **Continuar**.
4. Se perguntar sobre **Gemini** e **Google Analytics**, **desative ambos** → **Criar projeto**. Aguarde e clique **Continuar**.
5. Confira que o plano mostrado no canto inferior esquerdo é **Spark (sem custo)**. Não faça upgrade.

### 3.2 Criar o Realtime Database
1. No menu à esquerda: **Criação** (Build) → **Realtime Database** → **Criar banco de dados**.
2. Local: **Estados Unidos (us-central1)** → **Próxima**.
3. Regras de segurança: **Iniciar no modo bloqueado** → **Ativar**.
4. No topo da aba **Dados**, logo acima da árvore de dados (ao lado de um ícone de link), aparece a URL do banco, algo como `https://alexa-pc-xxxxx-default-rtdb.firebaseio.com`. **Copie essa URL**, não o endereço da barra do navegador. (Se colar o link do console, o agente converte sozinho, mas a skill precisa da URL certa.)
5. Aba **Regras**: confirme que está assim (é o conteúdo de `firebase/database.rules.json`) e clique **Publicar** se mudou algo:
   ```json
   { "rules": { ".read": false, ".write": false } }
   ```

### 3.3 Gerar a chave de serviço
1. Clique na engrenagem ao lado de "Visão geral do projeto" → **Configurações do projeto**.
2. Aba **Contas de serviço** → **Firebase Admin SDK** → **Gerar nova chave privada** → **Gerar chave**. Um arquivo `.json` é baixado.
3. Copie esse arquivo para **dois** lugares, com estes nomes exatos:
   - `C:\Users\Gabriel\Documents\alexa-pc\agent\credenciais\firebase-service-account.json`
   - `C:\Users\Gabriel\Documents\alexa-pc\skill\lambda\serviceAccount.json`
   (Os dois estão no `.gitignore`, então não vão para o GitHub.)
4. Apague o original da pasta Downloads. Essa chave dá acesso total ao banco.

### 3.4 Ligar o agente ao Firebase
1. `notepad C:\Users\Gabriel\Documents\alexa-pc\agent\.env` → em `FIREBASE_DATABASE_URL=` cole a URL do passo 3.2.4 → salve.
2. Reinicie: `Stop-ScheduledTask AlexaPC-Agente; Start-ScheduledTask AlexaPC-Agente`.
3. Confira o log; devem aparecer **Firebase conectado** e **Ouvindo comandos**:
   ```powershell
   Get-Content C:\Users\Gabriel\Documents\alexa-pc\agent\logs\agente.log -Tail 5 -Encoding utf8
   ```

---

## Parte 4: Skill da Alexa (15 min)

> Use **a mesma conta Amazon do seu Echo**. Skills em desenvolvimento só funcionam nos dispositivos dessa conta.

### 4.1 Criar a skill
1. Acesse **developer.amazon.com/alexa/console/ask** e entre (crie a conta de desenvolvedor se pedir; é grátis).
2. **Create Skill**.
3. **Skill name**: `Claude`. **Primary locale**: **Portuguese (BR)** → **Next**.
4. **Experience**: *Other* → **Model**: *Custom* → **Hosting**: *Alexa-hosted (Node.js)* → região *US East (N. Virginia)* → **Next**.
5. **Template**: *Start from Scratch* → **Next** → **Create Skill**. Aguarde ~1 min.

### 4.2 Modelo de interação
1. Aba **Build** → menu esquerdo **Interaction Model** → **JSON Editor**.
2. Apague tudo e cole o conteúdo de `skill\skill-package\interactionModels\custom\pt-BR.json`.
3. **Save** → **Build skill**. Espere "Build Successful" (1–2 min).
4. Confira em **Invocations → Skill Invocation Name** que está `meu claude` (a Amazon exige pelo menos 2 palavras).

### 4.3 Código
1. Aba **Code**. À esquerda há a pasta `lambda` com `index.js`, `package.json` e `util.js`.
2. Abra `lambda/index.js`, apague tudo e cole o conteúdo de `skill\lambda\index.js`.
3. Abra `lambda/package.json`, apague tudo e cole o de `skill\lambda\package.json`.
4. Para cada arquivo abaixo, clique no ícone **New File**, digite o caminho e cole o conteúdo do arquivo correspondente da pasta `skill\lambda`:
   - `lambda/comandos.js`
   - `lambda/fila.js`
   - `lambda/config.js`
   - `lambda/credenciais.js`: a chave da Parte 3.3 em base64. Gere com `node C:\Users\Gabriel\Documents\alexa-pc\skill\scripts\gerar-credenciais.js` e cole o conteúdo de `skill\lambda\credenciais.js`. Não envie o `serviceAccount.json` para o editor: com a chave em texto puro, o **Deploy** pode falhar devolvendo uma página HTML de login.
5. Pegue o **Skill ID**: na lista de skills (developer console → *Alexa Skills*), clique em **Copy Skill ID** abaixo do nome (começa com `amzn1.ask.skill.`).
6. Em `lambda/config.js`, preencha:
   ```js
   SKILL_ID: process.env.SKILL_ID || 'amzn1.ask.skill.SEU-ID',
   FIREBASE_DATABASE_URL: process.env.FIREBASE_DATABASE_URL || 'https://alexa-pc-xxxxx-default-rtdb.firebaseio.com',
   ```
7. **Save** → **Deploy**. Espere "Deployment successful".

### 4.4 Ativar testes
1. Aba **Test** → no seletor no topo, troque **Off** para **Development**.
2. Digite no simulador: `abrir meu claude` → deve responder "Claude aqui...".
3. Com um vídeo aberto no Brave, digite: `usar meu claude para pausar`.

---

## Parte 5: Usar

Com o Brave aberto num vídeo, fale para o Echo:

- "Alexa, usar meu Claude para pausar"
- "Alexa, usar meu Claude para avançar dois minutos"
- "Alexa, usar meu Claude para pular abertura"
- "Alexa, usar meu Claude para volta pro começo do episódio" (modo livre)
- "Alexa, abrir meu Claude" → "aumentar o volume" → "tela cheia" → "parar"

Se a Alexa não reconhecer "usar meu Claude para", teste "Alexa, peça ao meu Claude para …".

---

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| Alexa: "o computador não respondeu" | PC ligado? `npm run enviar -- saude` responde? Log tem "Firebase conectado"? |
| "A extensão do navegador não está conectada" | Brave aberto? Opções da extensão → Reconectar; confira porta/token |
| "Nenhuma aba com vídeo" | Abra o vídeo e dê play uma vez; recarregue a aba |
| Pular / próximo não funciona num serviço | Ajustar seletores em `extension/adapters/seletores.js` |
| Modo livre: erro de autenticação | Refazer a Parte 2 (novo token) |
| Alexa diz que a skill não está configurada | Preencher `SKILL_ID` em `lambda/config.js` e fazer Deploy |
| Deploy mostra uma página HTML (`<!DOCTYPE html>...`) | É falha de build, não de login. Confira se o `package.json` é o da pasta `skill\lambda` (firebase-admin 11, compatível com o Node 16 da Amazon) |
| Alexa: "problema com a resposta da skill" | Code → *CloudWatch Logs*; geralmente `serviceAccount.json` ausente ou URL errada |

Gerenciar o agente: `Start-ScheduledTask AlexaPC-Agente`, `Stop-ScheduledTask AlexaPC-Agente`; remover a inicialização: `cd agent; npm run remover-tarefa`.
