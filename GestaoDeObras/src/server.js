require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const routes  = require('./routes/endpoints');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Ficheiros estáticos (frontend) ─────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ── Rotas API ──────────────────────────────────────────────
app.use('/api', routes);

// ── Rota raíz → abre o frontend ───────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ── Arrancar servidor ──────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Servidor a correr em http://localhost:${PORT}`);
  console.log(`Frontend:            http://localhost:${PORT}`);
  console.log(`API:                 http://localhost:${PORT}/api`);
});
