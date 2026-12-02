export default async function handler(req, res) {
  const id = String(req.query.id || '')
  if (!/^[0-9a-f-]{20,}$/i.test(id)) {
    res.status(400).send('Invalid moment link')
    return
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://hbvwpsayixcubneanoxd.supabase.co'
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Yi8i3XGbHTK4dWqsidAXRQ_Er6-0wVz'
  let moment = null

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/moments?select=id,body,topic,visibility&id=eq.${encodeURIComponent(id)}&visibility=eq.public&limit=1`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    if (response.ok) {
      const rows = await response.json()
      moment = rows[0] || null
    }
  } catch (error) {
    // Continue with a safe generic preview if the database is temporarily unavailable.
  }

  const title = moment ? 'A moment on Life Moments' : 'Life Moments — Every moment matters'
  const description = moment
    ? String(moment.body || '').replace(/\\s+/g, ' ').trim().slice(0, 220)
    : 'Share real stories, small joys, and difficult days. No likes, no followers, no pressure.'
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char])
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const destination = '/?moment=' + encodeURIComponent(id)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  res.status(200).send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Life Moments">
<meta property="og:title" content="${safeTitle}"><meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="https://life-moments-nine.vercel.app/moment/${encodeURIComponent(id)}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta http-equiv="refresh" content="0;url=${destination}">
<script>window.location.replace(${JSON.stringify(destination)})</script>
</head><body><p>Opening this moment on <a href="${destination}">Life Moments</a>…</p></body></html>`)
}
