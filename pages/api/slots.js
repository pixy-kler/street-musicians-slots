const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Генерация слотов на N дней вперёд, круглосуточно, шаг 30 минут
async function ensureSlots(client) {
  const { rows } = await client.query('SELECT COUNT(*)::int AS cnt FROM slots');
  if (rows[0].cnt > 0) return;

  const daysAhead = 14;
  const startHour = 0;
  const endHour = 24;
  const stepMinutes = 30;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const values = [];
  for (let d = 0; d < daysAhead; d++) {
    const day = new Date(today);
    day.setDate(day.getDate() + d);

    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += stepMinutes) {
        const start = new Date(day);
        start.setHours(h, m, 0, 0);
        const end = new Date(start);
        end.setMinutes(end.getMinutes() + stepMinutes);
        values.push([start.toISOString(), end.toISOString()]);
      }
    }
  }

  const placeholders = values
    .map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`)
    .join(', ');
  const flat = values.flat();

  await client.query(
    `INSERT INTO slots (start_time, end_time) VALUES ${placeholders} ON CONFLICT DO NOTHING`,
    flat
  );
}

export default async function handler(req, res) {
  const client = await pool.connect();
  try {
    if (req.method === 'GET') {
      await ensureSlots(client);

      const query = `
        SELECT slots.*, bookings.name AS booked_by
        FROM slots
        LEFT JOIN bookings ON slots.id = bookings.slot_id
        ORDER BY slots.start_time
      `;
      const result = await client.query(query);
      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
      const { slot_id, name } = req.body;
      if (!slot_id || !name) {
        return res.status(400).json({ message: 'Нужны slot_id и name' });
      }

      const result = await client.query(
        `INSERT INTO bookings (slot_id, name)
         VALUES ($1, $2)
         ON CONFLICT (slot_id) DO NOTHING
         RETURNING id`,
        [slot_id, name]
      );

      if (result.rowCount === 0) {
        return res.status(409).json({ message: 'Слот уже занят' });
      }
      return res.status(200).json({ message: 'Слот успешно занят' });
    }

    if (req.method === 'DELETE') {
      const { slot_id, name } = req.body;
      if (!slot_id || !name) {
        return res.status(400).json({ message: 'Нужны slot_id и name' });
      }

      const result = await client.query(
        `DELETE FROM bookings
         WHERE slot_id = $1 AND name = $2
         RETURNING id`,
        [slot_id, name]
      );

      if (result.rowCount === 0) {
        return res.status(403).json({ message: 'Нет прав на отмену' });
      }
      return res.status(200).json({ message: 'Резервирование отменено' });
    }

    return res.status(405).json({ message: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
}