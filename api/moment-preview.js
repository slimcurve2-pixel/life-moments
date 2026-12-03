export default async function handler(req, res) {
  const id = String(req.query.id || '')
  if (!/^[0-9a-f-]{20,}$/i.test(id)) {
    res.status(400).send('Invalid moment link')
    return
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://hbvwpsayixcubneanoxd.supabase.co'
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  let moment = null

  try {
    if (!supabaseKey) throw new Error('Missing Supabase publishable key')
    const response = await fetch(
      `${supabaseUrl}/rest/v1/moments?select=id,author_id,body,topic,visibility,media_path&id=eq.${encodeURIComponent(id)}&visibility=eq.public&limit=1`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    if (response.ok) {
      const rows = await response.json()
      moment = rows[0] || null
      if (moment?.author_id) {
        const profileResponse = await fetch(
          `${supabaseUrl}/rest/v1/profiles?select=display_name,username& id=eq.${encodeURIComponent(moment.author_id)}&limit=1`.replace('select=display_name,username& id=', 'select=display_name,username&id='),
          { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
        )
        if (profileResponse.ok) {
          const profiles = await profileResponse.json()
          moment.profile = profiles[0] || null
        }
      }
    }
  } catch (error) {
    // Continue with a safe generic preview if the database is temporarily unavailable.
  }

  const author = String(moment?.profile?.display_name || '').trim()
  const body = String(moment?.body || '').replace(/\s+/g, ' ').trim()
  const title = moment
    ? (author ? `${author} shared a moment on Life Moments` : 'A moment on Life Moments')
    : 'Life Moments — Every moment matters'
  const description = moment
    ? (body || 'A real-life moment shared on Life Moments.').slice(0, 220)
    : 'Share real stories, small joys, and difficult days. No likes, no followers, no pressure.'
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char])
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const siteUrl = 'https://life-moments-nine.vercel.app'
  const canonical = `${siteUrl}/moment/${encodeURIComponent(id)}`
  const imageUrl = moment?.media_path ? `${siteUrl}/api/moment-image?id=${encodeURIComponent(id)}` : ''
  const destination = '/?moment=' + encodeURIComponent(id)
  const imageMeta = imageUrl
    ? `<meta property="og:image" content="${escapeHtml(imageUrl)}"><meta property="og:image:alt" content="Photo shared on Life Moments"><meta name="twitter:image" content="${escapeHtml(imageUrl)}">`
    : ''
  const authorMeta = author ? `<meta property="article:author" content="${escapeHtml(author)}">` : ''

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  res.status(200).send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Life Moments">
<meta property="og:title" content="${safeTitle}"><meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${escapeHtml(canonical)}"><meta property="og:locale" content="en_US">
${authorMeta}${imageMeta}
<meta name="twitter:card" content="${imageUrl ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta http-equiv="refresh" content="0;url=${destination}">
<script>window.location.replace(${JSON.stringify(destination)})</script>
</head><body><p>Opening this moment on <a href="${destination}">Life Moments</a>…</p></body></html>`)
}
