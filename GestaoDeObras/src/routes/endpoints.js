const express = require('express');
const router  = express.Router();

const clientes  = require('../controllers/clientes');
const orcamentos = require('../controllers/orcamentos');
const obras     = require('../controllers/obras');
const stocks    = require('../controllers/stocks');
const faturas   = require('../controllers/faturas');

// ── CLIENTES ──────────────────────────────────────────────
router.get   ('/clientes',              clientes.listar);
router.get   ('/clientes/:id',          clientes.detalhe);
router.post  ('/clientes',              clientes.criar);
router.put   ('/clientes/:id',          clientes.atualizar);
router.patch ('/clientes/:id/inativar', clientes.inativar);

// ── ORÇAMENTOS ────────────────────────────────────────────
router.get   ('/orcamentos',                  orcamentos.listar);
router.get   ('/orcamentos/:id',              orcamentos.detalhe);
router.post  ('/orcamentos',                  orcamentos.criar);
router.patch ('/orcamentos/:id/estado',       orcamentos.mudarEstado);

// ── OBRAS ─────────────────────────────────────────────────
router.get   ('/obras',                       obras.listar);
router.get   ('/obras/:id',                   obras.detalhe);
router.post  ('/obras',                       obras.abrir);
router.get   ('/obras/:id/progresso',         obras.progresso);
router.post  ('/obras/:id/registos-diarios',  obras.registarHoras);
router.post  ('/obras/:id/ocorrencias',       obras.registarOcorrencia);
router.patch ('/obras/:id/concluir',          obras.concluir);

// ── STOCKS / MATERIAIS ────────────────────────────────────
router.get   ('/materiais',                   stocks.listarMateriais);
router.post  ('/materiais',                   stocks.criarMaterial);
router.get   ('/materiais/alertas',           stocks.alertasStock);
router.get   ('/obras/:id/movimentos',        stocks.listarMovimentos);
router.post  ('/obras/:id/movimentos',        stocks.registarMovimento);

// ── FATURAS ───────────────────────────────────────────────
router.get   ('/faturas',                     faturas.listar);
router.get   ('/faturas/atraso',              faturas.emAtraso);
router.post  ('/faturas',                     faturas.emitir);
router.post  ('/faturas/:id/pagamentos',      faturas.registarPagamento);

module.exports = router;
