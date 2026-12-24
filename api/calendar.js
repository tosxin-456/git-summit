import { fetchCalendar } from '../lib/calendar.js';

export default async function handler(req, res) {
  const name = new URL(req.url, 'http://x').searchParams.get('user') ?? '';
  const { status, body } = await fetchCalendar(name.trim());
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', status === 200 ? 'public, s-maxage=3600' : 'no-store');
  res.end(JSON.stringify(body));
}
