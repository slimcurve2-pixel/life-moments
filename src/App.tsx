import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowUpRight, ArrowLeft, Bookmark, BarChart3, Check, ChevronDown, Compass, HeartHandshake, ImagePlus,
  LogIn, LogOut, MessageCircle, Plus, Search, Send, Shield, Sparkles, UserRound,
  X, Globe2, Lock, MoreHorizontal, Share2, Menu, Users, FileText, MessageSquare, Flag, RefreshCw
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Profile = { id: string; display_name: string; username: string | null; bio: string; avatar_url: string | null }
type Moment = { id: string; author_id: string; body: string; topic: string; visibility: 'public'|'private'; media_path: string|null; created_at: string; profile?: Profile; commentCount?: number }
type Comment = { id: string; body: string; author_id: string; created_at: string; profile?: Profile }

const topics = ['All moments','New beginnings','Love & relationships','Family','Personal growth','Hard days','Small joys','Work & purpose','Health & healing','Travel & change']
const initials = (name = 'M') => name.trim().split(/\s+/).slice(0,2).map(s => s[0]).join('').toUpperCase()
const timeAgo = (value: string) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds/60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds/3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds/86400)}d ago`
  return new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric'})
}

export default function App() {
  const [session, setSession] = useState<any>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [profile, setProfile] = useState<Profile|null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [profileUsername, setProfileUsername] = useState('')
  const [profileBio, setProfileBio] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [moments, setMoments] = useState<Moment[]>([])
  const [activeTopic, setActiveTopic] = useState('All moments')
  const [query, setQuery] = useState('')
  const [sharedMomentId] = useState(()=>new URLSearchParams(window.location.search).get('moment'))
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin'|'signup'>('signup')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authName, setAuthName] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [shareTarget, setShareTarget] = useState<{url:string;text:string}|null>(null)
  const [composeOpen, setComposeOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [draftTopic, setDraftTopic] = useState('New beginnings')
  const [visibility, setVisibility] = useState<'public'|'private'>('public')
  const [media, setMedia] = useState<File|null>(null)
  const [posting, setPosting] = useState(false)
  const [notice, setNotice] = useState('')
  const [commentsFor, setCommentsFor] = useState<string|null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [commentDraft, setCommentDraft] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [activeMomentMenu, setActiveMomentMenu] = useState<string|null>(null)

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({data}) => {
      if (!mounted) return
      setSession(data.session)
      setSessionReady(true)
    }).catch(() => {
      if (mounted) setSessionReady(true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!mounted) return
      setSession(next)
      setSessionReady(true)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const visitKey = 'life-moments-visit-recorded'
    if (sessionStorage.getItem(visitKey)) return
    sessionStorage.setItem(visitKey, '1')
    fetch('/api/track-visit').then(response => response.ok ? response.json() : null).then(result => {
      if (!result) return
      const referrer = document.referrer ? (() => { try { return new URL(document.referrer).hostname } catch { return '' } })() : ''
      return supabase.from('website_visits').insert({country_code:result.countryCode || null,referrer:referrer || null,page_path:window.location.pathname})
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!sessionReady) return
    if (session?.user) loadProfile(session.user.id)
    else setProfile(null)
  }, [sessionReady, session?.user?.id])

  useEffect(() => {
    if (!sessionReady) return
    loadMoments()
  }, [sessionReady, session?.user?.id, activeTopic])

  async function loadProfile(id: string) {
    const { data } = await supabase.from('profiles').select('*').eq('id',id).maybeSingle()
    if (data) setProfile(data as Profile)
  }

  function openProfileEditor() {
    setProfileName(profile?.display_name || '')
    setProfileUsername(profile?.username || '')
    setProfileBio(profile?.bio || '')
    setProfileError('')
    setProfileOpen(true)
    setMobileMenu(false)
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    if (!session?.user) return
    const cleanName = profileName.trim()
    const cleanUsername = profileUsername.trim().replace(/^@/, '').toLowerCase()
    if (!cleanName) { setProfileError('Please enter your name.'); return }
    if (cleanUsername && !/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setProfileError('Username must be 3–24 characters using letters, numbers, or underscores.')
      return
    }
    setProfileSaving(true); setProfileError('')
    const updates = {id:session.user.id,display_name:cleanName,username:cleanUsername || null,bio:profileBio.trim().slice(0,160)}
    const {data,error} = await supabase.from('profiles').update({display_name:updates.display_name,username:updates.username,bio:updates.bio}).eq('id',session.user.id).select('id,display_name,username,bio,avatar_url').single()
    if (error) {
      setProfileError(error.code === '23505' ? 'That username is already taken. Please choose another.' : error.message)
    } else {
      setProfile(data as Profile)
      setProfileOpen(false)
      setNotice('Your profile has been updated.')
      await loadMoments()
    }
    setProfileSaving(false)
  }

  async function loadMoments() {
    let request = supabase.from('moments').select('*').order('created_at',{ascending:false}).limit(60)
    if (session?.user) request = request.or('visibility.eq.public,author_id.eq.'+session.user.id)
    else request = request.eq('visibility','public')
    if (activeTopic !== 'All moments') request = request.eq('topic',activeTopic)
    if (sharedMomentId) request = request.eq('id',sharedMomentId)
    const { data, error } = await request
    if (error) { setNotice(error.message); return }
    const rows = (data || []) as Moment[]
    const { data: blockedRows } = session?.user ? await supabase.from('blocks').select('blocked_id').eq('blocker_id',session.user.id) : {data:[]}
    const blockedIds = new Set((blockedRows || []).map((row:any)=>row.blocked_id))
    const safeRows = rows.filter(row => !blockedIds.has(row.author_id))
    const ids = [...new Set(safeRows.map(row => row.author_id))]
    const { data: people } = ids.length ? await supabase.from('profiles').select('id,display_name,username,bio,avatar_url').in('id',ids) : {data:[]}
    const map = new Map((people || []).map((p:any) => [p.id,p]))
    setMoments(safeRows.map(row => ({...row,profile:map.get(row.author_id)})))
  }

  const visibleMoments = useMemo(() => moments.filter(m => (!sharedMomentId || m.id===sharedMomentId) && (!query || m.body.toLowerCase().includes(query.toLowerCase()) || m.topic.toLowerCase().includes(query.toLowerCase()) || m.profile?.display_name.toLowerCase().includes(query.toLowerCase()))), [moments,query,sharedMomentId])

  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setAuthBusy(true); setAuthMessage('')
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({email:authEmail,password:authPassword,options:{data:{display_name:authName.trim() || 'New member'}}})
        if (error) throw error
        if (!data.session) setAuthMessage('Check your email to confirm your account, then come back and sign in.')
        else setAuthOpen(false)
      } else {
        const { error } = await supabase.auth.signInWithPassword({email:authEmail,password:authPassword})
        if (error) throw error
        setAuthOpen(false)
      }
    } catch (err:any) { setAuthMessage(err.message || 'Something went wrong.') }
    finally { setAuthBusy(false) }
  }

  async function publishMoment(e: FormEvent) {
    e.preventDefault()
    if (!session?.user || !draft.trim()) return
    setPosting(true); setNotice('')
    try {
      let mediaPath: string|null = null
      if (media) {
        if (!media.type.startsWith('image/') || media.size > 5*1024*1024) throw new Error('Choose an image under 5 MB.')
        const extension = media.name.split('.').pop()?.toLowerCase() || 'jpg'
        mediaPath = `${session.user.id}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage.from('moment-media').upload(mediaPath,media,{contentType:media.type,upsert:false})
        if (uploadError) throw uploadError
      }
      const { error } = await supabase.from('moments').insert({author_id:session.user.id,body:draft.trim(),topic:draftTopic,visibility,media_path:mediaPath})
      if (error) throw error
      setDraft(''); setMedia(null); setComposeOpen(false); setVisibility('public')
      setActiveTopic('All moments'); await loadMoments()
      setNotice('Your moment is out in the world.')
    } catch (err:any) { setNotice(err.message || 'Could not publish your moment.') }
    finally { setPosting(false) }
  }

  async function openComments(momentId: string) {
    setCommentsFor(momentId); setComments([])
    const { data, error } = await supabase.from('comments').select('*').eq('moment_id',momentId).order('created_at',{ascending:true})
    if (error) { setNotice(error.message); return }
    const ids = [...new Set((data||[]).map((c:any)=>c.author_id))]
    const { data: people } = ids.length ? await supabase.from('profiles').select('id,display_name,username,bio,avatar_url').in('id',ids) : {data:[]}
    const map = new Map((people||[]).map((p:any)=>[p.id,p]))
    setComments((data||[]).map((c:any)=>({...c,profile:map.get(c.author_id)})))
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault()
    if (!session?.user) { setAuthOpen(true); return }
    if (!commentsFor || !commentDraft.trim()) return
    setCommentBusy(true)
    const { error } = await supabase.from('comments').insert({moment_id:commentsFor,author_id:session.user.id,body:commentDraft.trim()})
    if (error) setNotice(error.message)
    else { setCommentDraft(''); await openComments(commentsFor) }
    setCommentBusy(false)
  }

  function shareMoment(moment: Moment) {
    const url = `${location.origin}/?moment=${encodeURIComponent(moment.id)}`
    const author = moment.profile?.display_name ? ` from ${moment.profile.display_name}` : ''
    const excerpt = moment.body.replace(/\s+/g,' ').trim().slice(0,180)
    const text = `A moment${author} on Life Moments: ${excerpt}`
    setShareTarget({url,text})
  }

  async function shareTo(destination: string) {
    if (!shareTarget) return
    const {url,text} = shareTarget
    const encodedUrl = encodeURIComponent(url)
    const encodedText = encodeURIComponent(text)
    const targets: Record<string,string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
      telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      email: `mailto:?subject=${encodeURIComponent('A moment on Life Moments')}&body=${encodedText}%0A${encodedUrl}`
    }
    if (destination === 'instagram' || destination === 'more') {
      try {
        if (navigator.share) await navigator.share({title:'A moment on Life Moments',text,url})
        else { await navigator.clipboard.writeText(`${text} ${url}`); setNotice('Caption and link copied. Paste them into your Instagram post or story.') }
      } catch { /* share sheet dismissed */ }
      if (destination === 'instagram' && !navigator.share) setShareTarget(null)
      return
    }
    const target = targets[destination]
    if (target) window.open(target,'_blank','noopener,noreferrer')
    setShareTarget(null)
  }

  async function signInWithGoogle() {
    setAuthBusy(true); setAuthMessage('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider:'google',
      options:{redirectTo:window.location.origin}
    })
    if (error) { setAuthMessage(error.message); setAuthBusy(false) }
  }

  async function reportMoment(moment: Moment) {
    if (!session?.user) { setAuthOpen(true); setActiveMomentMenu(null); return }
    const { error } = await supabase.from('reports').insert({reporter_id:session.user.id,moment_id:moment.id,reported_user_id:moment.author_id,reason:'Community report'})
    setNotice(error ? error.message : 'Thank you. The moment has been reported for review.')
    setActiveMomentMenu(null)
  }

  async function blockAuthor(moment: Moment) {
    if (!session?.user) { setAuthOpen(true); setActiveMomentMenu(null); return }
    if (moment.author_id === session.user.id) return
    const { error } = await supabase.from('blocks').insert({blocker_id:session.user.id,blocked_id:moment.author_id})
    if (error) setNotice(error.message.includes('duplicate') ? 'You have already blocked this person.' : error.message)
    else { setNotice('This person is now blocked. Their public moments are hidden from your feed.'); await loadMoments() }
    setActiveMomentMenu(null)
  }

  async function signOut() { await supabase.auth.signOut(); setMobileMenu(false); setActiveMomentMenu(null) }

  if (window.location.pathname === '/admin') return <AdminDashboard session={session} sessionReady={sessionReady} onBack={()=>{window.location.href='/'}} />
  if (window.location.pathname.startsWith('/profile/')) return <PublicProfilePage />

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" aria-label="Life Moments home"><span className="brand-mark"><Sparkles size={19}/></span><span>life<span className="brand-light">moments</span></span></a>
      <div className="top-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a moment, a feeling, a story..." /></div>
      <div className="top-actions">
        {session ? <><button className="quiet-button desktop-only" onClick={()=>setComposeOpen(true)}><Plus size={17}/> Share a moment</button><button className="avatar-button" onClick={()=>setMobileMenu(!mobileMenu)}>{profile?.avatar_url ? <img src={profile.avatar_url}/> : initials(profile?.display_name || session.user.email || 'M')}</button></> :
          <><button className="text-button desktop-only" onClick={()=>{setAuthMode('signin');setAuthOpen(true)}}>Log in</button><button className="primary-button small" onClick={()=>{setAuthMode('signup');setAuthOpen(true)}}>Join the community <ArrowUpRight size={15}/></button></>}
      </div>
      {mobileMenu && <div className="profile-menu"><div className="menu-person"><b>{profile?.display_name || 'Your profile'}</b><span>{profile?.username ? '@'+profile.username+' · ' : ''}{session?.user?.email}</span></div><button onClick={openProfileEditor}><UserRound size={16}/> Edit profile</button>{session?.user?.app_metadata?.role==='admin'&&<a className="admin-menu-link" href="/admin"><Shield size={16}/> Admin dashboard</a>}<button onClick={()=>{setComposeOpen(true);setMobileMenu(false)}}><Plus size={16}/> Share a moment</button><button onClick={signOut}><LogOut size={16}/> Log out</button></div>}
    </header>

    <main className="layout">
      <aside className="left-rail">
        <div className="rail-intro"><span className="eyebrow">A SPACE TO BE HUMAN</span><h1>Every moment<br/><em>matters.</em></h1><p>The ordinary days, the turning points, and everything in between.</p></div>
        <div className="rail-nav"><span className="rail-label">EXPLORE</span><button className={activeTopic==='All moments'?'active':''} onClick={()=>setActiveTopic('All moments')}><Compass size={18}/> All moments</button>{topics.slice(1).map(topic=><button key={topic} className={activeTopic===topic?'active':''} onClick={()=>setActiveTopic(topic)}><span className="topic-dot"/> {topic}</button>)}</div>
        <div className="rail-note"><HeartHandshake size={20}/><p><b>No likes. No followers.</b><br/>Just real people, real stories, and a little more understanding.</p></div>
        <div className="rail-foot">Made for the moments that make us, us. <span>© 2026 Life Moments</span></div>
      </aside>

      <section className="feed-column">
        <div className="feed-heading"><div><span className="eyebrow">THE COMMUNITY</span><h2>{activeTopic==='All moments'?'Moments from everywhere':activeTopic}</h2><p>Honest stories from people living real life.</p></div><button className="filter-button" onClick={()=>setActiveTopic('All moments')}><Globe2 size={16}/> Public <ChevronDown size={14}/></button></div>
        {session && <button className="composer-teaser" onClick={()=>setComposeOpen(true)}><span className="teaser-avatar">{initials(profile?.display_name || 'You')}</span><span>What would you like to share today?</span><span className="teaser-plus"><Plus size={18}/></span></button>}
        {!session && <div className="welcome-strip"><div><b>A place for real life, not perfect posts.</b><span>Share a story, a small win, or a hard day. No likes. No followers. No pressure.</span><span className="welcome-trust">Free to join · Choose public or private sharing.</span></div><button onClick={()=>{setAuthMode('signup');setAuthOpen(true)}}>Create your free account <ArrowUpRight size={15}/></button></div>}
        {notice && <div className="notice"><span>{notice}</span><button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        <div className="feed-list">
          {visibleMoments.length===0 ? <div className="empty-state"><span className="empty-icon"><Sparkles size={24}/></span><h3>{query?'No moments found':'Your story could start something meaningful.'}</h3><p>{query?'Try a different word or topic.':'Share a thought, a small joy, or something you’re working through.'}</p>{session && <button className="primary-button" onClick={()=>setComposeOpen(true)}>Share a moment <Plus size={16}/></button>}</div> :
          visibleMoments.map(moment=><article className="moment-card" key={moment.id}>
             <div className="moment-top"><a className="person-link" href={moment.visibility==='public'&&moment.profile?.username ? '/profile/'+encodeURIComponent(moment.profile.username) : undefined}><div className="person-avatar">{moment.profile?.avatar_url?<img src={moment.profile.avatar_url}/>:initials(moment.profile?.display_name)}</div><div className="person-meta"><b>{moment.profile?.display_name || 'Community member'}</b><span>{moment.profile?.username ? '@'+moment.profile.username+' · ' : ''}{timeAgo(moment.created_at)}</span>{moment.visibility==='public'&&moment.profile?.bio&&<small className="person-bio">{moment.profile.bio}</small>}</div>{moment.visibility==='private'?<span className="moment-topic private-topic"><Lock size={11}/> Only you</span>:<span className="moment-topic">{moment.topic}</span>}</a><button className="more-button" aria-label="More options" onClick={()=>setActiveMomentMenu(activeMomentMenu===moment.id?null:moment.id)}><MoreHorizontal size={19}/></button>{activeMomentMenu===moment.id&&<div className="moment-actions-menu"><button onClick={()=>reportMoment(moment)}>Report this moment</button>{session?.user?.id!==moment.author_id&&<button onClick={()=>blockAuthor(moment)}>Block this person</button>}</div>}</div>
            <p className="moment-body">{moment.body}</p>
            {moment.media_path && <MomentImage path={moment.media_path}/>}
            <div className="moment-bottom">{moment.visibility==='private'?<span className="private-footnote"><Lock size={13}/> This moment is visible only to you.</span>:<><button onClick={()=>openComments(moment.id)}><MessageCircle size={17}/> Be there for them</button><button onClick={()=>shareMoment(moment)}><Share2 size={16}/> Share</button><span className="no-like-note"><HeartHandshake size={15}/> Kindness over metrics</span></>}</div>
          </article>)}
        </div>
        <footer className="mobile-foot">A quieter corner of the internet. <b>Life Moments</b></footer>
      </section>

      <aside className="right-rail">
        <div className="manifesto-card"><span className="manifesto-spark"><Sparkles size={18}/></span><span className="eyebrow">OUR LITTLE PROMISE</span><h3>Less performing.<br/><em>More belonging.</em></h3><p>No follower counts. No popularity contests. No endless scroll designed to keep you here.</p><div className="manifesto-rule"/><div className="promise"><Check size={16}/> Your story belongs to you</div><div className="promise"><Check size={16}/> Share at your own pace</div><div className="promise"><Check size={16}/> Be kind. Be real. Be here.</div></div>
        <div className="prompt-card"><span className="eyebrow">A GENTLE PROMPT</span><p>What's one small thing that made today feel a little lighter?</p><button onClick={()=>session?setComposeOpen(true):(setAuthMode('signup'),setAuthOpen(true))}>Reflect on this <ArrowUpRight size={15}/></button></div>
        <div className="safety-note"><Shield size={17}/><div><b>Your space, your boundaries.</b><p>Choose what you share. You can report or block at any time.</p></div></div>
      </aside>
    </main>

    {profileOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setProfileOpen(false)}}><section className="modal profile-modal"><button className="modal-close" onClick={()=>setProfileOpen(false)}><X/></button><span className="modal-mark"><UserRound/></span><span className="eyebrow">YOUR SPACE</span><h2>Make it yours.</h2><p className="modal-sub">A few details help people know who's sharing. Only add what you're comfortable with.</p><form onSubmit={saveProfile}><label>Display name<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={60} placeholder="Your name" required/></label><label>Username <span className="field-hint">Optional · 3–24 letters, numbers, or underscores</span><input value={profileUsername} onChange={e=>setProfileUsername(e.target.value)} maxLength={25} placeholder="yourname" autoCapitalize="none"/></label><label>Short bio <span className="field-hint">Optional · Up to 160 characters</span><textarea className="profile-bio-input" value={profileBio} onChange={e=>setProfileBio(e.target.value)} maxLength={160} placeholder="A little about you..."/></label>{profileError&&<div className="form-message">{profileError}</div>}<button className="primary-button full" disabled={profileSaving}>{profileSaving?'Saving...':'Save profile'} <Check size={16}/></button></form><div className="profile-privacy"><Lock size={13}/> Your email is never shown on your public profile.</div></section></div>}

    {authOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false)}}><section className="modal auth-modal"><button className="modal-close" onClick={()=>setAuthOpen(false)}><X/></button><span className="modal-mark"><Sparkles/></span><span className="eyebrow">WELCOME TO LIFE MOMENTS</span><h2>{authMode==='signup'?'Come as you are.':'Good to see you again.'}</h2><p className="modal-sub">{authMode==='signup'?'A place for your real life, not just the highlight reel.':'Pick up where you left off.'}</p><button type="button" className="google-auth-button" onClick={signInWithGoogle} disabled={authBusy}><b className="google-g">G</b> Continue with Google</button><div className="auth-divider"><span>or continue with email</span></div><form onSubmit={submitAuth}>{authMode==='signup'&&<label>Your name<input value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="How should we call you?" maxLength={60}/></label>}<label>Email address<input type="email" required value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" required minLength={6} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 6 characters"/></label>{authMessage&&<div className="form-message">{authMessage}</div>}<button className="primary-button full" disabled={authBusy}>{authBusy?'Please wait...':authMode==='signup'?'Create your account':'Log in'} <ArrowUpRight size={16}/></button></form><div className="auth-switch">{authMode==='signup'?'Already have an account?':'New here?'} <button onClick={()=>{setAuthMode(authMode==='signup'?'signin':'signup');setAuthMessage('')}}>{authMode==='signup'?'Log in':'Create an account'}</button></div><div className="privacy-line"><Lock size={13}/> Your account and private moments stay yours.</div></section></div>}

    {shareTarget && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShareTarget(null)}}><section className="modal share-modal"><button className="modal-close" onClick={()=>setShareTarget(null)}><X/></button><span className="modal-mark"><Share2/></span><span className="eyebrow">PASS THE MOMENT ON</span><h2>Share this moment.</h2><p className="modal-sub">Send this story to someone who might connect with it.</p><div className="share-grid"><button onClick={()=>shareTo('facebook')}><span className="share-icon facebook">f</span>Facebook</button><button onClick={()=>shareTo('whatsapp')}><span className="share-icon whatsapp">◉</span>WhatsApp</button><button onClick={()=>shareTo('telegram')}><span className="share-icon telegram">➤</span>Telegram</button><button onClick={()=>shareTo('x')}><span className="share-icon x-brand">𝕏</span>X</button><button onClick={()=>shareTo('instagram')}><span className="share-icon instagram">◎</span>Instagram</button><button onClick={()=>shareTo('email')}><span className="share-icon email">✉</span>Email</button><button className="share-copy" onClick={()=>{navigator.clipboard.writeText(shareTarget.url);setNotice('Moment link copied.');setShareTarget(null)}}><Share2 size={16}/> Copy link</button><button className="share-copy" onClick={()=>shareTo('more')}><Share2 size={16}/> More apps</button></div><p className="share-hint">Instagram sharing uses your phone's share menu when available; otherwise copy the link and paste it into your post or story.</p></section></div>}

    {composeOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setComposeOpen(false)}}><section className="modal compose-modal"><button className="modal-close" onClick={()=>setComposeOpen(false)}><X/></button><span className="eyebrow">A MOMENT OF YOURS</span><h2>Put it into words.</h2><p className="modal-sub">Big or small, joyful or messy. There's room for all of it.</p><form onSubmit={publishMoment}><textarea autoFocus value={draft} onChange={e=>setDraft(e.target.value)} maxLength={3000} placeholder="Today, something happened..." required/><div className="compose-meta"><select value={draftTopic} onChange={e=>setDraftTopic(e.target.value)}>{topics.slice(1).map(t=><option key={t}>{t}</option>)}</select><span>{draft.length}/3000</span></div><div className="compose-tools"><label className="upload-label"><ImagePlus size={17}/> Add a photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setMedia(e.target.files?.[0]||null)} hidden/></label>{media&&<span className="file-name">{media.name}<button type="button" onClick={()=>setMedia(null)}><X size={13}/></button></span>}<span className="tool-spacer"/><select value={visibility} onChange={e=>setVisibility(e.target.value as 'public'|'private')}><option value="public">🌍 Public</option><option value="private">🔒 Only me</option></select></div><button className="primary-button full" disabled={posting||!draft.trim()}>{posting?'Sharing...':'Share this moment'} <ArrowUpRight size={16}/></button></form><p className="compose-foot"><Shield size={13}/> You can choose who gets to see your moment.</p></section></div>}

    {commentsFor && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setCommentsFor(null)}}><section className="modal comments-modal"><button className="modal-close" onClick={()=>setCommentsFor(null)}><X/></button><span className="eyebrow">A LITTLE KINDNESS</span><h2>Be there for them.</h2><p className="modal-sub">Sometimes being heard makes all the difference.</p><div className="comments-list">{comments.length===0?<div className="no-comments">No words of support yet. You could be the first.</div>:comments.map(c=><div className="comment" key={c.id}><span className="comment-avatar">{initials(c.profile?.display_name)}</span><div><b>{c.profile?.display_name||'Community member'} <small>{timeAgo(c.created_at)}</small></b><p>{c.body}</p></div></div>)}</div><form className="comment-form" onSubmit={sendComment}><input value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder={session?'Leave a kind word...':'Log in to leave a kind word'} maxLength={1000}/><button className="send-button" disabled={commentBusy||!commentDraft.trim()}><Send size={17}/></button></form>{!session&&<button className="inline-login" onClick={()=>{setCommentsFor(null);setAuthOpen(true)}}>Log in to join the conversation</button>}</section></div>}
  </div>
}


function AdminDashboard({session,sessionReady,onBack}:{session:any;sessionReady:boolean;onBack:()=>void}) {
  const [stats,setStats] = useState<{members:number;moments:number;publicMoments:number;privateMoments:number;comments:number;reports:number;blocks:number;support:number}|null>(null)
  const [days,setDays] = useState<{label:string;count:number}[]>([])
  const [countries,setCountries] = useState<{label:string;count:number}[]>([])
  const [sources,setSources] = useState<{label:string;count:number}[]>([])
  const [visitTotal,setVisitTotal] = useState(0)
  const [loading,setLoading] = useState(false)
  const [error,setError] = useState('')
  const isAdmin = session?.user?.app_metadata?.role === 'admin'

  async function loadStats() {
    if (!isAdmin) return
    setLoading(true); setError('')
    try {
      const count = async (table:string, configure?:(q:any)=>any) => {
        let q = supabase.from(table).select('*',{count:'exact',head:true})
        if (configure) q = configure(q)
        const {count,error} = await q
        if (error) throw error
        return count || 0
      }
      const [members,moments,publicMoments,privateMoments,comments,reports,blocks,support] = await Promise.all([
        count('profiles'), count('moments'), count('moments',q=>q.eq('visibility','public')),
        count('moments',q=>q.eq('visibility','private')), count('comments'),
        count('reports'), count('blocks'), count('support_messages')
      ])
      setStats({members,moments,publicMoments,privateMoments,comments,reports,blocks,support})
      const now = new Date()
      const chartDays = await Promise.all(Array.from({length:7},async(_,i)=>{
        const day = new Date(now); day.setDate(now.getDate()-(6-i)); day.setHours(0,0,0,0)
        const next = new Date(day); next.setDate(day.getDate()+1)
        const n = await count('moments',q=>q.gte('created_at',day.toISOString()).lt('created_at',next.toISOString()))
        return {label:day.toLocaleDateString(undefined,{weekday:'short'}),count:n}
      }))
      setDays(chartDays)
      const since = new Date(); since.setDate(since.getDate()-30)
      const {data:visitRows,error:visitError} = await supabase.from('website_visits').select('country_code,referrer').gte('created_at',since.toISOString()).limit(5000)
      if (visitError) throw visitError
      const countryCounts = new Map<string,number>()
      const sourceCounts = new Map<string,number>()
      ;(visitRows || []).forEach((visit:any) => {
        const code = visit.country_code || 'Unknown'
        countryCounts.set(code,(countryCounts.get(code)||0)+1)
        const source = visit.referrer || 'Direct / no referrer'
        sourceCounts.set(source,(sourceCounts.get(source)||0)+1)
      })
      const displayNames = new Intl.DisplayNames(['en'],{type:'region'})
      setCountries([...countryCounts.entries()].map(([code,count])=>({label:code==='Unknown'?'Unknown':(displayNames.of(code)||code),count})).sort((a,b)=>b.count-a.count).slice(0,10))
      setSources([...sourceCounts.entries()].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count).slice(0,10))
      setVisitTotal((visitRows || []).length)
    } catch (e:any) { setError(e.message || 'Could not load dashboard statistics.') }
    finally { setLoading(false) }
  }

  useEffect(()=>{ if(sessionReady && isAdmin) loadStats() },[sessionReady,isAdmin])

  if (!sessionReady) return <main className="admin-page"><div className="admin-loading">Checking your account…</div></main>
  if (!session?.user) return <main className="admin-page"><section className="admin-denied"><Shield size={30}/><h1>Admin sign-in required</h1><p>Please sign in with your authorized Google account, then open this page again.</p><button className="primary-button" onClick={onBack}>Back to Life Moments</button></section></main>
  if (!isAdmin) return <main className="admin-page"><section className="admin-denied"><Shield size={30}/><h1>Access restricted</h1><p>This account does not have administrator permission.</p><button className="primary-button" onClick={onBack}>Back to Life Moments</button></section></main>

  const cards = [
    {label:'Registered members',value:stats?.members,icon:<Users size={19}/>},
    {label:'All moments',value:stats?.moments,icon:<FileText size={19}/>},
    {label:'Public moments',value:stats?.publicMoments,icon:<Globe2 size={19}/>},
    {label:'Private moments',value:stats?.privateMoments,icon:<Lock size={19}/>},
    {label:'Comments',value:stats?.comments,icon:<MessageSquare size={19}/>},
    {label:'Reports',value:stats?.reports,icon:<Flag size={19}/>},
    {label:'Blocks',value:stats?.blocks,icon:<Shield size={19}/>},
    {label:'Support messages',value:stats?.support,icon:<MessageCircle size={19}/>}
  ]
  const maxDay = Math.max(1,...days.map(d=>d.count))
  return <main className="admin-page">
    <header className="admin-top"><a className="brand" href="/"><span className="brand-mark"><Sparkles size={19}/></span><span>life<span className="brand-light">moments</span></span></a><button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Back to app</button></header>
    <section className="admin-content">
      <div className="admin-heading"><div><span className="eyebrow">PRIVATE ADMIN AREA</span><h1>Dashboard</h1><p>Platform overview and community activity.</p></div><button className="admin-refresh" onClick={loadStats} disabled={loading}><RefreshCw size={15}/> {loading?'Refreshing…':'Refresh stats'}</button></div>
      {error&&<div className="admin-error">{error}</div>}
      <div className="admin-stat-grid">{cards.map(card=><article className="admin-stat" key={card.label}><span className="admin-stat-icon">{card.icon}</span><span className="admin-stat-label">{card.label}</span><strong>{card.value===undefined?'—':card.value.toLocaleString()}</strong></article>)}</div>
      <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Website visitors</h2><p>Estimated visitor countries and referral sources over the last 30 days. {visitTotal.toLocaleString()} visits recorded.</p></div><Globe2 size={20}/></div><div className="admin-traffic-grid"><div><h3>Top countries</h3>{countries.length ? countries.map(item=><div className="admin-traffic-row" key={item.label}><span>{item.label}</span><strong>{item.count}</strong></div>) : <p className="admin-empty">No visits recorded yet.</p>}</div><div><h3>Traffic sources</h3>{sources.length ? sources.map(item=><div className="admin-traffic-row" key={item.label}><span>{item.label}</span><strong>{item.count}</strong></div>) : <p className="admin-empty">No sources recorded yet.</p>}</div></div></section>
      <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Moments activity</h2><p>New moments published over the last 7 days.</p></div><BarChart3 size={20}/></div><div className="admin-bars">{days.map(day=><div className="admin-bar-item" key={day.label}><strong>{day.count}</strong><div className="admin-bar-track"><span style={{height:(day.count/maxDay*100)+'%'}}/></div><small>{day.label}</small></div>)}</div></section>
      <p className="admin-security-note"><Shield size={14}/> Administrator access is restricted to the authorized account. Statistics are read directly from Supabase.</p>
    </section>
  </main>
}

function MomentImage({path}:{path:string}) {
  const [url,setUrl] = useState('')
  useEffect(()=>{let alive=true;supabase.storage.from('moment-media').createSignedUrl(path,3600).then(({data})=>{if(alive&&data?.signedUrl)setUrl(data.signedUrl)});return()=>{alive=false}},[path])
  return url ? <img className="moment-image" src={url} alt="Shared moment"/> : null
}


function PublicProfilePage() {
  const username = decodeURIComponent(window.location.pathname.split('/profile/')[1] || '').replace(/^@/,'').toLowerCase()
  const [person,setPerson] = useState<Profile|null>(null)
  const [moments,setMoments] = useState<Moment[]>([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')

  useEffect(() => {
    let alive = true
    async function load() {
      setLoading(true); setError('')
      const {data:profileData,error:profileError} = await supabase
        .from('profiles').select('id,display_name,username,bio,avatar_url').eq('username',username).maybeSingle()
      if (profileError || !profileData) {
        if (alive) { setError('This profile could not be found.'); setLoading(false) }
        return
      }
      const {data:momentData,error:momentError} = await supabase
        .from('moments').select('*').eq('author_id',profileData.id).eq('visibility','public')
        .order('created_at',{ascending:false}).limit(30)
      if (alive) {
        setPerson(profileData as Profile)
        setMoments((momentData || []).map((m:any)=>({...m,profile:profileData})))
        if (momentError) setError(momentError.message)
        setLoading(false)
      }
    }
    if (username) load()
    else { setError('This profile could not be found.'); setLoading(false) }
    return () => { alive=false }
  },[username])

  async function shareProfile() {
    const url = window.location.href
    const text = person ? `Check out ${person.display_name}'s public profile on Life Moments.` : 'Check out this Life Moments profile.'
    try {
      if (navigator.share) {
        await navigator.share({title:'Life Moments profile',text,url})
      } else {
        await navigator.clipboard.writeText(url)
        setError('')
        window.alert('Profile link copied. You can paste it anywhere.')
      }
    } catch {
      // Share sheet dismissed or unavailable.
    }
  }

  return <div className="public-profile-page">
    <header className="public-profile-top">
      <a className="brand" href="/" aria-label="Life Moments home"><span className="brand-mark"><Sparkles size={19}/></span><span>life<span className="brand-light">moments</span></span></a>
      <a className="profile-home-link" href="/"><ArrowLeft size={15}/> Back to Life Moments</a>
    </header>
    <main className="public-profile-main">
      {loading ? <div className="profile-loading">Loading profile…</div> :
      error || !person ? <section className="profile-not-found"><span className="modal-mark"><UserRound/></span><h1>Profile not found</h1><p>{error || 'This profile is no longer available.'}</p><a className="primary-button" href="/">Return to Life Moments <ArrowUpRight size={15}/></a></section> :
      <>
        <section className="public-profile-card">
          <div className="public-profile-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:initials(person.display_name)}</div>
          <div className="public-profile-copy">
            <span className="eyebrow">LIFE MOMENTS MEMBER</span>
            <h1>{person.display_name}</h1>
            {person.username && <div className="public-profile-username">@{person.username}</div>}
            {person.bio && <p>{person.bio}</p>}
            <div className="profile-mini-stats"><span><strong>{moments.length}</strong> public {moments.length===1?'moment':'moments'}</span><span>•</span><span>No likes. No followers.</span></div>
          </div>
          <div className="profile-share-actions"><div className="profile-share-note"><Shield size={16}/><span>Public moments only</span></div><button className="profile-share-button" onClick={shareProfile}><Share2 size={15}/> Share profile</button></div>
        </section>
        <section className="public-profile-feed">
          <div className="public-profile-heading"><div><span className="eyebrow">THEIR MOMENTS</span><h2>Stories shared publicly</h2></div><span>{moments.length} {moments.length===1?'moment':'moments'}</span></div>
          {moments.length===0 ? <div className="profile-empty"><Sparkles size={22}/><h3>A quiet space for now.</h3><p>This member hasn't shared any public moments yet.</p></div> :
          moments.map(moment=><article className="moment-card profile-moment" key={moment.id}>
            <div className="moment-top"><div className="person-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:initials(person.display_name)}</div><div className="person-meta"><b>{person.display_name}</b><span>{person.username?'@'+person.username+' · ':''}{timeAgo(moment.created_at)}</span></div><span className="moment-topic">{moment.topic}</span></div>
            <p className="moment-body">{moment.body}</p>
            {moment.media_path && <MomentImage path={moment.media_path}/>}
            <div className="moment-bottom"><span className="profile-public-label"><Globe2 size={13}/> Public moment</span></div>
          </article>)}
        </section>
      </>}
    </main>
  </div>
}
