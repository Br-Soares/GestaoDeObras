#  GestãoObras — Sistema de Gestão de Obras

API REST + Frontend para gestão completa de obras de construção civil: clientes, orçamentos, obras, stocks e faturação.

---

##  Índice

- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e configuração](#instalação-e-configuração)
- [Arrancar o projeto](#arrancar-o-projeto)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Rotas da API](#rotas-da-api)
- [Testes no site](#testes-no-site)
- [Testes via REST Client / cURL](#testes-via-rest-client--curl)
- [Fluxo de trabalho completo](#fluxo-de-trabalho-completo)

---

## Tecnologias

- **Node.js** + **Express 4** — servidor e API REST
- **PostgreSQL** — base de dados relacional
- **dotenv** — gestão de variáveis de ambiente
- **nodemon** — hot-reload em desenvolvimento
- **HTML / CSS / JavaScript** — frontend estático servido pelo próprio servidor

---

## Pré-requisitos

- Node.js **v18+**
- PostgreSQL **v14+** em execução local (ou remoto)
- `npm` ou `yarn`

---

## Instalação e configuração

### 1. Clonar / descompactar o projeto

```bash
unzip GestaoDeObras.zip
cd GestaoDeObras
```

### 2. Instalar dependências

```bash
npm install
```

### 3. Configurar variáveis de ambiente

Copia o ficheiro de exemplo e preenche com os teus dados:

```bash
cp .env.example .env
```

Abre o ficheiro `.env` e edita:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=gestao_obras
DB_USER=postgres
DB_PASSWORD=a_tua_password
PORT=3000
```

### 4. Criar a base de dados no PostgreSQL

Acede ao PostgreSQL e cria a base de dados:

```sql
CREATE DATABASE gestao_obras;
```

A aplicação usa as seguintes tabelas (devem existir na BD):
`cliente`, `empregado`, `orcamento`, `orcamento_material`, `orcamento_aprovacao`, `obra`, `obra_empregado`, `obra_fase`, `obra_ocorrencia`, `registo_diario_trabalho`, `material`, `fornecedor_material_preco`, `movimento_stock`, `fatura`, `pagamento`

E as seguintes views: `v_faturas_atraso`, `v_stock_alerta`

> Importa o script SQL de criação de tabelas antes de arrancar o servidor.

---

## Arrancar o projeto

### Modo desenvolvimento (com hot-reload)

abri o terminal da pasta src

```bash
npm run dev (dentro do src)
```

### Modo produção

```bash
npm start
```

O servidor fica disponível em:

```
 http://localhost:3000        → Frontend (interface web)
 http://localhost:3000/api    → API REST
```

> **Nota:** O `package.json` aponta para `src/index.js` nos scripts `start` e `dev`, mas o ficheiro principal é `src/server.js`. Se obtiveres erro de arranque, edita o `package.json` e substitui `src/index.js` por `src/server.js` nas duas entradas.

---

## Estrutura do projeto

```
GestaoDeObras/
├── public/
│   ├── index.html        # Interface web (SPA)
│   ├── app.js            # Lógica do frontend
│   └── style.css         # Estilos
├── src/
│   ├── server.js         # Ponto de entrada do servidor
│   ├── db/
│   │   └── db.js         # Pool de ligações ao PostgreSQL
│   ├── controllers/
│   │   ├── clientes.js
│   │   ├── orcamentos.js
│   │   ├── obras.js
│   │   ├── stocks.js
│   │   └── faturas.js
│   └── routes/
│       └── endpoints.js  # Definição de todas as rotas
├── testes/
│   ├── testes.http       # Testes para REST Client (VS Code)
│   └── testes-curl.sh    # Script de testes com cURL
├── .env.example
└── package.json
```

---

## Rotas da API

Base URL: `http://localhost:3000/api`

### Clientes

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/clientes` | Listar clientes (filtro: `?nome=` ou `?nif=`) |
| `GET` | `/clientes/:id` | Detalhe do cliente + obras associadas |
| `POST` | `/clientes` | Criar novo cliente |
| `PUT` | `/clientes/:id` | Atualizar dados do cliente |
| `PATCH` | `/clientes/:id/inativar` | Inativar cliente |

### Orçamentos

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/orcamentos` | Listar orçamentos (filtro: `?estado=`, `?cliente_id=`) |
| `GET` | `/orcamentos/:id` | Detalhe + materiais estimados |
| `POST` | `/orcamentos` | Criar orçamento |
| `PATCH` | `/orcamentos/:id/estado` | Mudar estado (Aprovado / Recusado / Expirado) |

### Obras

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/obras` | Listar obras (filtro: `?estado=`) |
| `GET` | `/obras/:id` | Detalhe completo (equipa, fases, ocorrências) |
| `POST` | `/obras` | Abrir obra a partir de orçamento aprovado |
| `GET` | `/obras/:id/progresso` | % de horas e custo consumidos |
| `POST` | `/obras/:id/registos-diarios` | Registar horas de trabalho |
| `POST` | `/obras/:id/ocorrencias` | Registar ocorrência no diário de obra |
| `PATCH` | `/obras/:id/concluir` | Concluir obra |

### Materiais e Stock

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/materiais` | Listar materiais (inclui flag de alerta de stock) |
| `POST` | `/materiais` | Criar material |
| `GET` | `/materiais/alertas` | Materiais com stock abaixo do mínimo |
| `GET` | `/obras/:id/movimentos` | Histórico de movimentos de stock de uma obra |
| `POST` | `/obras/:id/movimentos` | Registar saída, entrada ou devolução de material |

### Faturas

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/faturas` | Listar faturas (filtro: `?estado=`) |
| `GET` | `/faturas/atraso` | Faturas em atraso (via view SQL) |
| `POST` | `/faturas` | Emitir fatura (obra tem de estar Concluída) |
| `POST` | `/faturas/:id/pagamentos` | Registar pagamento |

---

## Testes no site

Após arrancar o servidor, acede a `http://localhost:3000` e segue os passos abaixo pela interface gráfica:

### Dashboard

Ao abrir o site, o **Dashboard** mostra os contadores gerais:
- Obras em Curso
- Orçamentos Pendentes
- Clientes Ativos
- Faturas em Atraso
- Lista de obras recentes e alertas de stock

### 1. Criar um Cliente

1. Navega para **Clientes** no menu lateral
2. Clica no botão **+ Novo** (canto superior direito)
3. Preenche o formulário:
   - **Nome:** João Silva Lda.
   - **NIF:** 123456789
   - **Morada:** Rua das Flores 10, Lisboa
   - **Telefone:** 912345678
   - **Email:** joao@email.com
4. Confirma — o cliente aparece na lista com o código `CLI-0001`

### 2. Criar um Orçamento

1. Navega para **Orçamentos**
2. Clica em **+ Novo**
3. Preenche:
   - **Cliente:** seleciona o cliente criado
   - **Descrição técnica:** Remodelação completa de cozinha
   - **Horas previstas:** 80
   - **Duração estimada:** 10 dias
   - **Validade:** 2026-12-31
4. Opcionalmente adiciona materiais ao orçamento
5. O orçamento é criado com estado **Pendente**

### 3. Aprovar o Orçamento

1. Na lista de orçamentos, abre o orçamento criado
2. Muda o estado para **Aprovado**
3. Indica a forma de confirmação (email, telefone, etc.)

> Só é possível abrir uma obra a partir de um orçamento **Aprovado**.

### 4. Abrir uma Obra

1. Navega para **Obras**
2. Clica em **+ Novo**
3. Seleciona o orçamento aprovado
4. Define:
   - **Encarregado responsável**
   - **Data de início prevista**
   - **Data de fim prevista**
5. A obra é criada com estado **Em Curso** e código `OBR-2026-0001`

### 5. Gerir a Obra em Curso

Dentro do detalhe de uma obra podes:

- **Registar horas de trabalho** — vai ao separador de registos diários, indica o empregado, a data e as horas gastas. O custo de mão-de-obra é atualizado automaticamente.
- **Registar ocorrência** — regista eventos no diário da obra (meteorológica, acidente, visita de cliente, etc.)
- **Ver progresso** — consulta a percentagem de horas e custo consumidos vs. previsto

### 6. Gerir Materiais e Stock

1. Navega para **Materiais & Stock**
2. Cria um material:
   - **Código:** CIM-001
   - **Descrição:** Cimento Portland 50kg
   - **Unidade:** un
   - **Stock atual:** 50
   - **Stock mínimo:** 20
3. Para registar saída de material de uma obra, vai ao detalhe da obra → separador Movimentos:
   - **Tipo:** saída
   - **Material:** seleciona o material
   - **Quantidade:** 5
4. Os alertas de stock (stock abaixo do mínimo) aparecem no Dashboard e em **Materiais → Alertas**

### 7. Concluir a Obra

1. Abre o detalhe da obra
2. Clica em **Concluir Obra**
3. O estado muda para **Concluída** e fica registada a data real de fecho

### 8. Emitir Fatura

> A obra tem de estar **Concluída** para emitir fatura.

1. Navega para **Faturas**
2. Clica em **+ Novo**
3. Seleciona a obra concluída
4. Escolhe o tipo de valor:
   - **Custo real** — valor baseado nas horas e materiais efetivamente gastos
   - **Valor contratado** — valor do orçamento aprovado
5. Define a data de vencimento
6. A fatura é emitida com estado **Pendente**

### 9. Registar Pagamento

1. Abre o detalhe da fatura
2. Clica em **Registar Pagamento**
3. Indica o valor pago e o método (transferência, MB Way, cheque, etc.)
4. O estado da fatura atualiza automaticamente para **Parcialmente Paga** ou **Paga**

### 10. Verificar Faturas em Atraso

No Dashboard e em **Faturas → Em Atraso** aparecem todas as faturas com data de vencimento ultrapassada e estado ainda não pago.

---

## Fluxo de trabalho completo

O sistema segue este ciclo obrigatório de estados:

```
[Cliente] → [Orçamento Pendente] → [Orçamento Aprovado]
                                          ↓
                                    [Obra Em Curso]
                                          ↓
                                   [Obra Concluída]
                                          ↓
                                  [Fatura Pendente]
                                          ↓
                                    [Fatura Paga]
```

Regras de negócio importantes:
- Só é possível abrir uma obra a partir de um orçamento com estado **Aprovado**
- Não é possível registar horas ou movimentos de stock numa obra **Concluída**
- Só é possível emitir fatura de uma obra **Concluída**
- O stock do armazém é atualizado automaticamente a cada saída ou devolução de material
- O custo real da obra (mão-de-obra e materiais) é recalculado a cada registo