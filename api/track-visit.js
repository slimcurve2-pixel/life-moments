export default function handler(req, res) {
  const rawCountry = req.headers['x-vercel-ip-country'] || ''
  const countryCode = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : null
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.status(200).json({ countryCode })
}
