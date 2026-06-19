const pool = require('../db/db');

// GET /materiais — listar com alerta de stock mínimo
const listarMateriais = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT m.*,
              (m.stock_atual <= m.stock_minimo) AS alerta_stock
       FROM material m WHERE m.ativo=true ORDER BY m.descricao`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /materiais
const criarMaterial = async (req, res) => {
  const { codigo, descricao, unidade, stock_atual, stock_minimo } = req.body;
  if (!codigo || !descricao || !unidade)
    return res.status(400).json({ erro: 'Campos obrigatórios: codigo, descricao, unidade' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO material (codigo, descricao, unidade, stock_atual, stock_minimo)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [codigo, descricao, unidade, stock_atual || 0, stock_minimo || 0]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ erro: 'Código de material já existe' });
    res.status(500).json({ erro: err.message });
  }
};

// POST /obras/:id/movimentos — saída ou devolução de material (RF03.1 / RF03.2)
const registarMovimento = async (req, res) => {
  const { id: obra_id } = req.params;
  const { material_id, tipo, quantidade, registado_por, observacoes } = req.body;

  if (!material_id || !tipo || !quantidade)
    return res.status(400).json({ erro: 'Campos obrigatórios: material_id, tipo, quantidade' });

  if (!['saida', 'devolucao', 'entrada'].includes(tipo))
    return res.status(400).json({ erro: 'Tipo inválido. Use: saida, devolucao, entrada' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verificar obra não concluída
    const obra = await client.query('SELECT estado FROM obra WHERE id=$1', [obra_id]);
    if (obra.rows[0]?.estado === 'Concluida')
      return res.status(400).json({ erro: 'Obra concluída — não é possível registar movimentos' });

    // Buscar preço atual do material (RF03.4)
    const mat = await client.query(
      `SELECT m.stock_atual, fmp.preco_unitario
       FROM material m
       LEFT JOIN fornecedor_material_preco fmp ON fmp.material_id = m.id AND fmp.ativo=true
       WHERE m.id=$1
       ORDER BY fmp.data_vigencia DESC LIMIT 1`,
      [material_id]
    );
    if (!mat.rows.length) return res.status(404).json({ erro: 'Material não encontrado' });

    const preco_unitario = mat.rows[0].preco_unitario || 0;
    const stock_atual    = Number(mat.rows[0].stock_atual);

    // Verificar stock suficiente numa saída
    if (tipo === 'saida' && stock_atual < quantidade)
      return res.status(400).json({ erro: `Stock insuficiente. Disponível: ${stock_atual}` });

    // Registar movimento
    const { rows } = await client.query(
      `INSERT INTO movimento_stock (obra_id, material_id, tipo, quantidade, preco_unitario, registado_por, observacoes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [obra_id, material_id, tipo, quantidade, preco_unitario, registado_por, observacoes]
    );

    // Atualizar stock do armazém
    const delta = tipo === 'saida' ? -quantidade : quantidade;
    await client.query(
      'UPDATE material SET stock_atual = stock_atual + $1 WHERE id=$2',
      [delta, material_id]
    );

    // Recalcular custo real de materiais na obra
    await client.query(
      `UPDATE obra SET custo_real_materiais = (
         SELECT COALESCE(SUM(CASE WHEN tipo='saida' THEN custo_total ELSE -custo_total END), 0)
         FROM movimento_stock WHERE obra_id=$1 AND tipo IN ('saida','devolucao')
       ) WHERE id=$1`,
      [obra_id]
    );

    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  } finally {
    client.release();
  }
};

// GET /obras/:id/movimentos — histórico de movimentos de uma obra
const listarMovimentos = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `SELECT ms.*, m.descricao AS material, m.unidade
       FROM movimento_stock ms
       JOIN material m ON m.id = ms.material_id
       WHERE ms.obra_id=$1
       ORDER BY ms.data_movimento DESC`,
      [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /materiais/alertas — stock abaixo do mínimo (RF03.5)
const alertasStock = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM v_stock_alerta');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

module.exports = { listarMateriais, criarMaterial, registarMovimento, listarMovimentos, alertasStock };
