const pool = require('../db/db');

// GET /orcamentos
const listar = async (req, res) => {
  const { cliente_id, estado } = req.query;
  let query = `SELECT o.*, c.nome AS cliente_nome
               FROM orcamento o JOIN cliente c ON c.id = o.cliente_id WHERE 1=1`;
  const params = [];

  if (cliente_id) { params.push(cliente_id); query += ` AND o.cliente_id = $${params.length}`; }
  if (estado)     { params.push(estado);      query += ` AND o.estado = $${params.length}`; }

  query += ' ORDER BY o.criado_em DESC';

  try {
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /orcamentos/:id
const detalhe = async (req, res) => {
  const { id } = req.params;
  try {
    const orc = await pool.query(
      `SELECT o.*, c.nome AS cliente_nome
       FROM orcamento o JOIN cliente c ON c.id = o.cliente_id WHERE o.id = $1`,
      [id]
    );
    if (!orc.rows.length) return res.status(404).json({ erro: 'Orçamento não encontrado' });

    const materiais = await pool.query(
      `SELECT om.*, m.descricao, m.unidade
       FROM orcamento_material om JOIN material m ON m.id = om.material_id
       WHERE om.orcamento_id = $1`,
      [id]
    );

    res.json({ ...orc.rows[0], materiais: materiais.rows });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /orcamentos
const criar = async (req, res) => {
  const { cliente_id, criado_por, descricao_tecnica, horas_previstas, duracao_estimada_dias, data_validade, materiais } = req.body;
  if (!cliente_id || !criado_por)
    return res.status(400).json({ erro: 'Campos obrigatórios: cliente_id, criado_por' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Código único: ORC-2024-0001
    const total = await client.query('SELECT COUNT(*) FROM orcamento');
    const codigo = `ORC-${new Date().getFullYear()}-${String(Number(total.rows[0].count) + 1).padStart(4, '0')}`;

    // Calcular custo previsto com base nos materiais fornecidos
    let custo_previsto = 0;
    if (materiais && materiais.length) {
      for (const m of materiais) {
        custo_previsto += m.quantidade * m.preco_unitario;
      }
    }

    const { rows } = await client.query(
      `INSERT INTO orcamento (codigo, cliente_id, criado_por, descricao_tecnica, horas_previstas, custo_previsto, duracao_estimada_dias, data_validade)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [codigo, cliente_id, criado_por, descricao_tecnica, horas_previstas || 0, custo_previsto, duracao_estimada_dias, data_validade]
    );
    const orcamento = rows[0];

    // Inserir materiais estimados
    if (materiais && materiais.length) {
      for (const m of materiais) {
        await client.query(
          `INSERT INTO orcamento_material (orcamento_id, material_id, quantidade, preco_unitario)
           VALUES ($1,$2,$3,$4)`,
          [orcamento.id, m.material_id, m.quantidade, m.preco_unitario]
        );
      }
    }

    await client.query('COMMIT');
    res.status(201).json(orcamento);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  } finally {
    client.release();
  }
};

// PATCH /orcamentos/:id/estado — mudar estado (Pendente → Aprovado / Recusado)
const mudarEstado = async (req, res) => {
  const { id } = req.params;
  const { estado, forma_confirmacao, registado_por } = req.body;
  const estadosValidos = ['Aprovado', 'Recusado', 'Expirado'];

  if (!estadosValidos.includes(estado))
    return res.status(400).json({ erro: `Estado inválido. Use: ${estadosValidos.join(', ')}` });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'UPDATE orcamento SET estado=$1 WHERE id=$2 RETURNING *',
      [estado, id]
    );
    if (!rows.length) return res.status(404).json({ erro: 'Orçamento não encontrado' });

    // Registar aprovação (RF01.8)
    if (estado === 'Aprovado' && forma_confirmacao && registado_por) {
      await client.query(
        `INSERT INTO orcamento_aprovacao (orcamento_id, forma_confirmacao, registado_por)
         VALUES ($1,$2,$3) ON CONFLICT (orcamento_id) DO NOTHING`,
        [id, forma_confirmacao, registado_por]
      );
    }

    await client.query('COMMIT');
    res.json({ mensagem: `Orçamento marcado como ${estado}`, orcamento: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: err.message });
  } finally {
    client.release();
  }
};

module.exports = { listar, detalhe, criar, mudarEstado };
