const pool = require('../db/db');

// GET /faturas
const listar = async (req, res) => {
  const { estado } = req.query;
  let query = `
    SELECT f.*, c.nome AS cliente_nome, o.numero_obra
    FROM fatura f
    JOIN cliente c ON c.id = f.cliente_id
    JOIN obra    o ON o.id = f.obra_id
    WHERE 1=1`;
  const params = [];

  if (estado) { params.push(estado); query += ` AND f.estado = $${params.length}`; }
  query += ' ORDER BY f.data_emissao DESC';

  try {
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /faturas — emitir fatura (RF05.3)
const emitir = async (req, res) => {
  const { obra_id, tipo_valor, data_vencimento, emitida_por } = req.body;
  if (!obra_id || !data_vencimento)
    return res.status(400).json({ erro: 'Campos obrigatórios: obra_id, data_vencimento' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const obra = await client.query(
      `SELECT o.*, orc.custo_previsto, orc.cliente_id
       FROM obra o JOIN orcamento orc ON orc.id = o.orcamento_id
       WHERE o.id=$1`,
      [obra_id]
    );
    if (!obra.rows.length) return res.status(404).json({ erro: 'Obra não encontrada' });
    if (obra.rows[0].estado !== 'Concluida')
      return res.status(400).json({ erro: 'A obra tem de estar Concluída para emitir fatura' });

    const o = obra.rows[0];
    const valor_total = (tipo_valor === 'valor_contratado')
      ? o.custo_previsto
      : (o.custo_real_mao_obra + o.custo_real_materiais);

    // Número de fatura: FAT-2024-0001
    const total = await client.query('SELECT COUNT(*) FROM fatura');
    const numero_fatura = `FAT-${new Date().getFullYear()}-${String(Number(total.rows[0].count) + 1).padStart(4, '0')}`;

    const { rows } = await client.query(
      `INSERT INTO fatura (numero_fatura, obra_id, cliente_id, valor_total, tipo_valor, data_vencimento, emitida_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [numero_fatura, obra_id, o.cliente_id, valor_total, tipo_valor || 'custo_real', data_vencimento, emitida_por]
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

// POST /faturas/:id/pagamentos — registar pagamento (RF05.4)
const registarPagamento = async (req, res) => {
  const { id } = req.params;
  const { valor_pago, metodo, observacoes } = req.body;
  if (!valor_pago || !metodo)
    return res.status(400).json({ erro: 'Campos obrigatórios: valor_pago, metodo' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const fat = await client.query('SELECT valor_total FROM fatura WHERE id=$1', [id]);
    if (!fat.rows.length) return res.status(404).json({ erro: 'Fatura não encontrada' });

    await client.query(
      `INSERT INTO pagamento (fatura_id, valor_pago, metodo, observacoes)
       VALUES ($1,$2,$3,$4)`,
      [id, valor_pago, metodo, observacoes]
    );

    // Recalcular estado da fatura
    const pago = await client.query(
      'SELECT COALESCE(SUM(valor_pago),0) AS total_pago FROM pagamento WHERE fatura_id=$1',
      [id]
    );
    const total_pago  = Number(pago.rows[0].total_pago);
    const valor_total = Number(fat.rows[0].valor_total);

    const novo_estado = total_pago >= valor_total ? 'Paga' : 'Parcialmente Paga';
    await client.query('UPDATE fatura SET estado=$1 WHERE id=$2', [novo_estado, id]);

    await client.query('COMMIT');
    res.status(201).json({ mensagem: `Pagamento registado. Fatura: ${novo_estado}`, total_pago });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  } finally {
    client.release();
  }
};

// GET /faturas/atraso — RF05.5
const emAtraso = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM v_faturas_atraso');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

module.exports = { listar, emitir, registarPagamento, emAtraso };
