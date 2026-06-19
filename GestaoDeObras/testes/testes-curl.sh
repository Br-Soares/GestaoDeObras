#!/bin/bash
# ============================================================
#  TESTES CURL — API GESTÃO DE OBRAS
#  Corre com: bash testes/testes-curl.sh
# ============================================================

BASE="http://localhost:3000/api"
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "\n${BLUE}═══════════════════════════════════════${NC}"
echo -e "${BLUE}  TESTES API — GESTÃO DE OBRAS${NC}"
echo -e "${BLUE}═══════════════════════════════════════${NC}\n"

# ── CLIENTES ────────────────────────────────────────────────
echo -e "${GREEN}[1] Criar cliente${NC}"
curl -s -X POST "$BASE/clientes" \
  -H "Content-Type: application/json" \
  -d '{"nome":"João Silva Lda.","nif":"123456789","morada":"Rua das Flores 10, Lisboa","telefone":"912345678","email":"joao@email.com"}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[2] Listar clientes${NC}"
curl -s "$BASE/clientes" | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[3] Ver cliente ID 1${NC}"
curl -s "$BASE/clientes/1" | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

# ── ORÇAMENTOS ───────────────────────────────────────────────
echo -e "\n${GREEN}[4] Criar orçamento${NC}"
curl -s -X POST "$BASE/orcamentos" \
  -H "Content-Type: application/json" \
  -d '{"cliente_id":1,"criado_por":1,"descricao_tecnica":"Remodelação cozinha","horas_previstas":80,"duracao_estimada_dias":10}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[5] Aprovar orçamento${NC}"
curl -s -X PATCH "$BASE/orcamentos/1/estado" \
  -H "Content-Type: application/json" \
  -d '{"estado":"Aprovado","forma_confirmacao":"email","registado_por":1}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

# ── OBRAS ─────────────────────────────────────────────────────
echo -e "\n${GREEN}[6] Abrir obra${NC}"
curl -s -X POST "$BASE/obras" \
  -H "Content-Type: application/json" \
  -d '{"orcamento_id":1,"encarregado_id":1,"data_inicio_prevista":"2026-07-01","data_fim_prevista":"2026-07-15"}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[7] Registar horas de trabalho${NC}"
curl -s -X POST "$BASE/obras/1/registos-diarios" \
  -H "Content-Type: application/json" \
  -d '{"empregado_id":1,"data_registo":"2026-07-01","horas_gastas":8}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[8] Registar ocorrência${NC}"
curl -s -X POST "$BASE/obras/1/ocorrencias" \
  -H "Content-Type: application/json" \
  -d '{"tipo":"meteorologica","descricao":"Chuva intensa durante a manha."}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[9] Ver progresso da obra${NC}"
curl -s "$BASE/obras/1/progresso" | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[10] Concluir obra${NC}"
curl -s -X PATCH "$BASE/obras/1/concluir" | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

# ── MATERIAIS ─────────────────────────────────────────────────
echo -e "\n${GREEN}[11] Criar material com stock baixo${NC}"
curl -s -X POST "$BASE/materiais" \
  -H "Content-Type: application/json" \
  -d '{"codigo":"CIM-001","descricao":"Cimento Portland 50kg","unidade":"un","stock_atual":5,"stock_minimo":20}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[12] Ver alertas de stock${NC}"
curl -s "$BASE/materiais/alertas" | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

# ── FATURAS ───────────────────────────────────────────────────
echo -e "\n${GREEN}[13] Emitir fatura${NC}"
curl -s -X POST "$BASE/faturas" \
  -H "Content-Type: application/json" \
  -d '{"obra_id":1,"tipo_valor":"custo_real","data_vencimento":"2026-08-15","emitida_por":1}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${GREEN}[14] Registar pagamento${NC}"
curl -s -X POST "$BASE/faturas/1/pagamentos" \
  -H "Content-Type: application/json" \
  -d '{"valor_pago":1500.00,"metodo":"transferencia"}' | python3 -m json.tool 2>/dev/null || echo "resposta recebida"

echo -e "\n${BLUE}═══════════════════════════════════════${NC}"
echo -e "${BLUE}  TESTES CONCLUÍDOS${NC}"
echo -e "${BLUE}═══════════════════════════════════════${NC}\n"
