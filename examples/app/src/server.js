import express from 'express';

const app = express();
const port = process.env.PORT || 3000;

app.get('/health', (req, res) => {
  res.json({ ok: true, db: Boolean(process.env.DATABASE_URL), cache: Boolean(process.env.REDIS_URL) });
});

app.listen(port, () => {
  console.log(`listening on ${port}`);
});
