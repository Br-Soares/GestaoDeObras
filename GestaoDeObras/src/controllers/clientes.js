const pool = require('../db/db');

// GET /clientes — listar todos (com filtro por nome/nif)
const listar = async (req, res) => {
  const { nome, nif } = req.query;
  let query = 'SELECT * FROM cliente WHERE 1=1';
  const params = [];

  if (nome) { params.push(`%${nome}%`); query += ` AND nome ILIKE $${params.length}`; }
  if (nif)  { params.push(nif);          query += ` AND nif = $${params.length}`; }

  query += ' ORDER BY nome';

  try {
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /clientes/:id — detalhe + obras associadas
const detalhe = async (req, res) => {
  const { id } = req.params;
  try {
    const cliente = await pool.query('SELECT * FROM cliente WHERE id = $1', [id]);
    if (!cliente.rows.length) return res.status(404).json({ erro: 'Cliente não encontrado' });

    const obras = await pool.query(
      `SELECT o.numero_obra, o.estado, o.data_inicio_real, o.data_fim_real,
              (o.custo_real_mao_obra + o.custo_real_materiais) AS custo_real
       FROM obra o
       JOIN orcamento orc ON orc.id = o.orcamento_id
       WHERE orc.cliente_id = $1
       ORDER BY o.criado_em DESC`,
      [id]
    );

    res.json({ ...cliente.rows[0], obras: obras.rows });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /clientes — criar
const criar = async (req, res) => {
  const { nome, nif, morada, telefone, email } = req.body;
  if (!nome || !nif || !morada || !telefone || !email)
    return res.status(400).json({ erro: 'Campos obrigatórios: nome, nif, morada, telefone, email' });

  try {
    // Gerar número de cliente automático: CLI-0001, CLI-0002, ...
    const total = await pool.query('SELECT COUNT(*) FROM cliente');
    const numero_cliente = `CLI-${String(Number(total.rows[0].count) + 1).padStart(4, '0')}`;

    const { rows } = await pool.query(
      `INSERT INTO cliente (numero_cliente, nome, nif, morada, telefone, email)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [numero_cliente, nome, nif, morada, telefone, email]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ erro: 'NIF já registado' });
    res.status(500).json({ erro: err.message });
  }
};

// PUT /clientes/:id — atualizar
const atualizar = async (req, res) => {
  const { id } = req.params;
  const { nome, morada, telefone, email } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE cliente SET nome=$1, morada=$2, telefone=$3, email=$4, atualizado_em=NOW()
       WHERE id=$5 RETURNING *`,
      [nome, morada, telefone, email, id]
    );
    if (!rows.length) return res.status(404).json({ erro: 'Cliente não encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// PATCH /clientes/:id/inativar — RF00.5
const inativar = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      'UPDATE cliente SET ativo=false, atualizado_em=NOW() WHERE id=$1 RETURNING *',
      [id]
    );
    if (!rows.length) return res.status(404).json({ erro: 'Cliente não encontrado' });
    res.json({ mensagem: 'Cliente inativado', cliente: rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

module.exports = { listar, detalhe, criar, atualizar, inativar };
