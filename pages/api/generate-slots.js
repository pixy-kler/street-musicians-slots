const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { startDate, endDate, startHour = 8, endHour = 22 } = req.body;

  const slots = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += 30) {
        const slotStart = new Date(d);
        slotStart.setHours(h, m, 0, 0);
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(slotEnd.getMinutes() + 30);
        slots.push({ start_time: slotStart, end_time: slotEnd });
      }
    }
  }

  const client = await pool.connect();
  try {
    for (const s of slots) {
      await client.query(
        'INSERT INTO slots (start_time, end_time) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [s.start_time, s.end_time]
      );
    }
    res.status(200).json({ message: `Сгенерировано ${slots.length} слотов` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
}