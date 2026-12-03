export default async function handler(req, res) {
  const id = String(req.query.id || '')
  if (!/^[0-9a-f-]{20,}$/i.test(id)) {
    res.status(400).send('Invalid image link')
    return
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://hbvwpsayixcubneanoxd.supabase.co'
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseKey) {
    res.status(500).send('Storage configuration unavailable')
    return
  }

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/moments?select=media_path,visibility&id=eq.${encodeURIComponent(id)}&visibility=eq.public&limit=1`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    if (!response.ok) {
      res.status(404).send('Image not found')
      return
    }

    const rows = await response.json()
    const path = rows[0]?.media_path
    if (!path) {
      res.status(404).send('Image not found')
      return
    }

    const imageResponse = await fetch(
      `${supabaseUrl}/storage/v1/object/${encodeURIComponent('moment-media')}/${path.split('/').map(encodeURIComponent).join('/')}`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    if (!imageResponse.ok) {
      res.status(404).send('Image not found')
      return
    }

    const contentType = imageResponse.headers.get('content-type') || 'image/jpeg'
    const buffer = Buffer.from(await imageResponse.arrayBuffer())
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    res.setHeader('Content-Length', String(buffer.length))
    res.status(200).send(buffer)
  } catch {
    res.status(404).send('Image not found')
  }
}
