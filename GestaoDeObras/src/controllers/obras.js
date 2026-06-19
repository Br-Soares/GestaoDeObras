const pool = require('../db/db');

// GET /obras
const listar = async (req, res) => {
  const { estado } = req.query;
  let query = `
    SELECT o.*, c.nome AS cliente_nome, e.nome AS encarregado_nome,
           orc.custo_previsto,
           (o.custo_real_mao_obra + o.custo_real_materiais) AS custo_real
    FROM obra o
    JOIN orcamento orc ON orc.id = o.orcamento_id
    JOIN cliente c     ON c.id   = orc.cliente_id
    LEFT JOIN empregado e ON e.id = o.encarregado_id
    WHERE 1=1`;
  const params = [];

  if (estado) { params.push(estado); query += ` AND o.estado = $${params.length}`; }
  query += ' ORDER BY o.criado_em DESC';

  try {
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /obras/:id — detalhe completo
const detalhe = async (req, res) => {
  const { id } = req.params;
  try {
    const obra = await pool.query(
      `SELECT o.*, c.nome AS cliente_nome, e.nome AS encarregado_nome,
              orc.custo_previsto, orc.horas_previstas
       FROM obra o
       JOIN orcamento orc ON orc.id = o.orcamento_id
       JOIN cliente c ON c.id = orc.cliente_id
       LEFT JOIN empregado e ON e.id = o.encarregado_id
       WHERE o.id = $1`,
      [id]
    );
    if (!obra.rows.length) return res.status(404).json({ erro: 'Obra não encontrada' });

    const [equipa, fases, ocorrencias] = await Promise.all([
      pool.query(
        `SELECT oe.*, e.nome, e.cargo FROM obra_empregado oe
         JOIN empregado e ON e.id = oe.empregado_id WHERE oe.obra_id = $1`,
        [id]
      ),
      pool.query('SELECT * FROM obra_fase WHERE obra_id=$1 ORDER BY ordem', [id]),
      pool.query('SELECT * FROM obra_ocorrencia WHERE obra_id=$1 ORDER BY data_ocorrencia DESC', [id]),
    ]);

    res.json({
      ...obra.rows[0],
      equipa: equipa.rows,
      fases: fases.rows,
      ocorrencias: ocorrencias.rows,
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// POST /obras — abrir obra a partir de orçamento aprovado (RF02.1)
const abrir = async (req, res) => {
  const { orcamento_id, encarregado_id, data_inicio_prevista, data_fim_prevista } = req.body;
  if (!orcamento_id)
    return res.status(400).json({ erro: 'Campo obrigatório: orcamento_id' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verificar que o orçamento está aprovado
    const orc = await client.query('SELECT estado FROM orcamento WHERE id=$1', [orcamento_id]);
    if (!orc.rows.length) return res.status(404).json({ erro: 'Orçamento não encontrado' });
    if (orc.rows[0].estado !== 'Aprovado')
      return res.status(400).json({ erro: 'O orçamento tem de estar Aprovado para abrir obra' });

    // Número de obra único: OBR-2024-0001
    const total = await client.query('SELECT COUNT(*) FROM obra');
    const numero_obra = `OBR-${new Date().getFullYear()}-${String(Number(total.rows[0].count) + 1).padStart(4, '0')}`;

    const { rows } = await client.query(
      `INSERT INTO obra (numero_obra, orcamento_id, encarregado_id, data_inicio_prevista, data_fim_prevista)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [numero_obra, orcamento_id, encarregado_id, data_inicio_prevista, data_fim_prevista]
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

// POST /obras/:id/registos-diarios — registo de horas (RF02.3)
const registarHoras = async (req, res) => {
  const { id } = req.params;
  const { empregado_id, data_registo, horas_gastas } = req.body;
  if (!empregado_id || !data_registo || !horas_gastas)
    return res.status(400).json({ erro: 'Campos obrigatórios: empregado_id, data_registo, horas_gastas' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verificar que a obra não está concluída
    const obra = await client.query('SELECT estado FROM obra WHERE id=$1', [id]);
    if (obra.rows[0]?.estado === 'Concluida')
      return res.status(400).json({ erro: 'Obra concluída — não é possível registar mais horas' });

    const emp = await client.query('SELECT custo_hora FROM empregado WHERE id=$1', [empregado_id]);
    const custo_hora = emp.rows[0]?.custo_hora || 0;

    const { rows } = await client.query(
      `INSERT INTO registo_diario_trabalho (obra_id, empregado_id, data_registo, horas_gastas, custo_hora)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [id, empregado_id, data_registo, horas_gastas, custo_hora]
    );

    // Atualizar custo real de mão-de-obra na obra
    await client.query(
      `UPDATE obra SET custo_real_mao_obra = (
         SELECT COALESCE(SUM(custo_total),0) FROM registo_diario_trabalho WHERE obra_id=$1
       ) WHERE id=$1`,
      [id]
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

// POST /obras/:id/ocorrencias — diário de obra (RF02.5)
const registarOcorrencia = async (req, res) => {
  const { id } = req.params;
  const { data_ocorrencia, tipo, descricao } = req.body;
  if (!descricao) return res.status(400).json({ erro: 'Campo obrigatório: descricao' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO obra_ocorrencia (obra_id, data_ocorrencia, tipo, descricao)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [id, data_ocorrencia || new Date(), tipo, descricao]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// PATCH /obras/:id/concluir — fecho técnico (RF05.1)
const concluir = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `UPDATE obra SET estado='Concluida', data_fim_real=CURRENT_DATE
       WHERE id=$1 AND estado='Em Curso' RETURNING *`,
      [id]
    );
    if (!rows.length)
      return res.status(400).json({ erro: 'Obra não encontrada ou já concluída/cancelada' });

    res.json({ mensagem: 'Obra concluída. Notificação enviada para serviços administrativos.', obra: rows[0] });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

// GET /obras/:id/progresso — RF02.6 / RF04.3
const progresso = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `SELECT
         o.numero_obra, o.estado,
         orc.horas_previstas,
         orc.custo_previsto,
         COALESCE(SUM(rdt.horas_gastas), 0)          AS horas_reais,
         o.custo_real_mao_obra,
         o.custo_real_materiais,
         (o.custo_real_mao_obra + o.custo_real_materiais) AS custo_real_total,
         ROUND(COALESCE(SUM(rdt.horas_gastas),0) / NULLIF(orc.horas_previstas,0) * 100, 1) AS pct_horas,
         ROUND((o.custo_real_mao_obra + o.custo_real_materiais) / NULLIF(orc.custo_previsto,0) * 100, 1) AS pct_custo
       FROM obra o
       JOIN orcamento orc ON orc.id = o.orcamento_id
       LEFT JOIN registo_diario_trabalho rdt ON rdt.obra_id = o.id
       WHERE o.id = $1
       GROUP BY o.id, orc.horas_previstas, orc.custo_previsto`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ erro: 'Obra não encontrada' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
};

module.exports = { listar, detalhe, abrir, registarHoras, registarOcorrencia, concluir, progresso };
