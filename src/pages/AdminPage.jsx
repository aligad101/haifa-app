import { useEffect, useRef, useState } from 'react'
import AdminOrdersPage from './AdminOrdersPage'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../supabase'
import QRScannerCamera from '../components/QRScannerCamera'

const TIER_RATE = { free:15, regular:18, gold:22 }
const REWARDS = [
  { name:'Free espresso',          pts:50  },
  { name:'Free croissant',         pts:50  },
  { name:'Free bagel',             pts:80  },
  { name:'Free specialty tea',     pts:100 },
  { name:'Free bagel with spread', pts:150 },
  { name:'Free regular hot drink', pts:150 },
  { name:'Free iced latte',        pts:200 },
  { name:'Free classic cookie',    pts:200 },
  { name:'Free refresher',         pts:200 },
  { name:'Free large iced latte',  pts:250 },
  { name:'Free specialty drink',   pts:300 },
  { name:'Free sandwich',          pts:400 },
  { name:'Free milk cake',         pts:500 },
]

// Mask email: k***@gmail.com
function maskEmail(email) {
  if (!email) return ''
  const [user, domain] = email.split('@')
  return user.charAt(0) + '***@' + domain
}

// Mask phone: ***1234
function maskPhone(phone) {
  if (!phone) return ''
  return '***' + phone.slice(-4)
}

// Short unique ID: #A1F8K2
function shortId(id) {
  return '#' + (id || '').slice(0,6).toUpperCase()
}

function decodeQR(text) {
  console.log('Scanned QR raw:', text) // debug log

  // Format 1: { user_id: "..." } — current format
  try {
    const d = JSON.parse(text)
    if (d.user_id) return d.user_id
  } catch {}

  // Format 2: { userId: "..." } — old format fallback
  try {
    const d = JSON.parse(text)
    if (d.userId) return d.userId
  } catch {}

  // Format 3: base64 encoded token
  try {
    const d = JSON.parse(atob(text))
    if (d.userId) return d.userId
    if (d.user_id) return d.user_id
  } catch {}

  console.warn('Could not decode QR:', text)
  return null
}

export default function AdminPage() {
  const { profile, signOut } = useAuth()
  const { showToast } = useToast()
  const [view,    setView   ] = useState('dashboard') // dashboard | scanner | customer | history | promos | orders
  const [historyUser, setHistoryUser] = useState(null)
  const [promos,      setPromos     ] = useState([])
  const [promoLoading,setPromoLoading]=useState(false)
  const [newPromo,    setNewPromo   ] = useState({ code:'', reward_pts:50, description:'', expires_at:'', max_uses:'' })
  const [historyTxns, setHistoryTxns] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [stats,   setStats  ] = useState({ customers:0, pointsIssued:0, redeemed:0, goldMembers:0 })
  const [recent,  setRecent ] = useState([])
  const [customer,setCustomer] = useState(null)
  const [addAmt,  setAddAmt ] = useState('')
  const [loading, setLoading] = useState(false)
  const lastScan = useRef({})

  useEffect(() => { fetchStats() }, [])
  useEffect(() => {
    const t = setInterval(fetchStats, 30000)
    return () => clearInterval(t)
  }, [])

  async function openPromos() {
    setView('promos')
    setPromoLoading(true)
    try {
      const { data } = await supabase.from('promo_codes').select('*').order('created_at', { ascending:false })
      setPromos(data || [])
    } catch {}
    finally { setPromoLoading(false) }
  }

  async function createPromo() {
    if (!newPromo.code.trim() || !newPromo.reward_pts) return
    setPromoLoading(true)
    try {
      const insert = {
        code: newPromo.code.trim().toUpperCase(),
        reward_pts: parseInt(newPromo.reward_pts),
        description: newPromo.description.trim() || null,
        expires_at: newPromo.expires_at || null,
        max_uses: newPromo.max_uses ? parseInt(newPromo.max_uses) : null,
        active: true, uses: 0
      }
      const { error } = await supabase.from('promo_codes').insert(insert)
      if (error) { showToast(error.message.includes('unique') ? 'Code already exists' : error.message); return }
      showToast(`✓ Promo code ${insert.code} created!`)
      setNewPromo({ code:'', reward_pts:50, description:'', expires_at:'', max_uses:'' })
      openPromos()
    } catch { showToast('Failed to create promo') }
    finally { setPromoLoading(false) }
  }

  async function togglePromo(promo) {
    await supabase.from('promo_codes').update({ active: !promo.active }).eq('id', promo.id)
    setPromos(ps => ps.map(p => p.id===promo.id ? {...p, active:!p.active} : p))
  }

  async function openHistory(txnEntry) {
    // txnEntry has profiles.name and user_id from transactions
    const userId = txnEntry.user_id
    if (!userId) return
    setHistoryLoading(true)
    setHistoryUser(txnEntry.profiles?.name || 'Unknown')
    setView('history')
    try {
      const { data } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)
      setHistoryTxns(data || [])
    } catch { setHistoryTxns([]) }
    finally { setHistoryLoading(false) }
  }

  function formatTime(ts) {
    if (!ts) return ''
    const d = new Date(ts)
    const now = new Date()
    const diff = now - d
    if (diff < 60000)   return 'Just now'
    if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`
    return d.toLocaleDateString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
  }

  async function fetchStats() {
    try {
      const [{ count:c }, { data:pts }, { count:r }, { count:g }] = await Promise.all([
        supabase.from('profiles').select('id',{count:'exact',head:true}).neq('role','admin'),
        supabase.from('transactions').select('points').eq('type','earn'),
        supabase.from('transactions').select('id',{count:'exact',head:true}).eq('type','redeem'),
        supabase.from('profiles').select('id',{count:'exact',head:true}).eq('tier','gold'),
      ])
      setStats({ customers:c??0, pointsIssued:pts?.reduce((s,r)=>s+(r.points??0),0)??0, redeemed:r??0, goldMembers:g??0 })
      const { data:txns } = await supabase.from('transactions').select('*, profiles(name)').order('created_at',{ascending:false}).limit(10)
      setRecent(txns??[])
    } catch {}
  }

  async function handleQRScan(text) {
    const userId = decodeQR(text)
    if (!userId) {
      showToast('Invalid QR code — try again')
      setView('dashboard')
      return
    }

    // Duplicate scan guard (5 second cooldown per user)
    const now = Date.now()
    if (lastScan.current[userId] && now - lastScan.current[userId] < 5000) {
      showToast('Already scanned — wait a moment')
      setView('dashboard')
      return
    }
    lastScan.current[userId] = now

    setLoading(true)
    try {
      // Load customer profile
      const { data, error } = await supabase
        .from('profiles').select('id,name,points,tier,email,phone,birthday').eq('id', userId).single()
      if (error || !data) {
        showToast('Customer not found')
        setView('dashboard')
        return
      }

      // Check for pending rewards
      const { data: pending } = await supabase
        .from('pending_rewards')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      // Check if today is customer's birthday
      const isBirthday = (() => {
        if (!data.birthday) return false
        const dob   = new Date(data.birthday + 'T00:00:00')
        const today = new Date()
        return dob.getMonth() === today.getMonth() && dob.getDate() === today.getDate()
      })()

      setCustomer({ ...data, pendingReward: pending || null, isBirthday })
      setAddAmt('')
      setView('customer')
    } catch(e) {
      console.error('handleQRScan error:', e)
      showToast('Error loading customer')
      setView('dashboard')
    } finally {
      setLoading(false)
    }
  }

  async function addPoints() {
    const amt = parseFloat(addAmt)
    if (!amt || amt <= 0) return showToast('Enter a valid purchase amount')
    setLoading(true)
    try {
      const rate = TIER_RATE[customer.tier] ?? 5
      const pts  = Math.round(amt * rate)
      await supabase.from('profiles').update({ points: customer.points + pts }).eq('id', customer.id)
      await supabase.from('transactions').insert({ user_id:customer.id, type:'earn', points:pts, note:`$${amt} purchase` })
      showToast(`✓ +${pts} pts added to ${customer.name}!`)
      setView('dashboard'); setCustomer(null); setAddAmt(''); fetchStats()
    } catch { showToast('Failed to add points') }
    finally { setLoading(false) }
  }

  async function redeemPendingReward(pending) {
    setLoading(true)
    try {
      await supabase.from('pending_rewards').update({ status:'used' }).eq('id', pending.id)
      showToast(`✓ ${pending.reward_name} redeemed for ${customer.name}!`)
      setView('dashboard'); setCustomer(null); fetchStats()
    } catch { showToast('Redemption failed') }
    finally { setLoading(false) }
  }

  async function redeemReward(reward) {
    if (reward.pts > 0 && customer.points < reward.pts) return showToast('Not enough points')
    setLoading(true)
    try {
      // Deduct points and record transaction
      if (reward.pts > 0) {
        await supabase.from('profiles').update({ points: customer.points - reward.pts }).eq('id', customer.id)
      }
      await supabase.from('transactions').insert({ user_id:customer.id, type:'redeem', points: reward.pts > 0 ? -reward.pts : 0, note: reward.pts === 0 ? '🎂 Birthday reward' : reward.name })
      showToast(`✓ ${reward.name} given to ${customer.name}!`)
      setView('dashboard'); setCustomer(null); fetchStats()
    } catch { showToast('Redemption failed') }
    finally { setLoading(false) }
  }

  if (view === 'orders') return <AdminOrdersPage onBack={()=>setView('dashboard')}/>

  // ── PROMOS VIEW ──────────────────────────────────────────
  if (view === 'promos') return (
    <div className="screen fade-up">
      <div style={{ background:'#111', padding:'16px 20px', display:'flex', alignItems:'center', gap:12 }}>
        <button onClick={()=>setView('dashboard')} style={{ background:'rgba(255,255,255,0.15)', border:'none', borderRadius:8, padding:'8px 16px', color:'#fff', fontSize:13, cursor:'pointer' }}>← Back</button>
        <div style={{ fontFamily:'var(--font-display)', fontSize:18, color:'#fff' }}>Promo Codes</div>
      </div>
      <div style={{ padding:16 }}>
        {/* Create new promo */}
        <div className="card" style={{ marginBottom:16 }}>
          <div style={{ fontWeight:600, fontSize:15, marginBottom:12 }}>Create New Code</div>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <div style={{ display:'flex', gap:8 }}>
              <div style={{ flex:1 }}>
                <div className="input-label">Code</div>
                <input className="input-field" placeholder="SUMMER25" value={newPromo.code}
                  onChange={e=>setNewPromo(p=>({...p,code:e.target.value.toUpperCase()}))}
                  style={{ marginTop:4, textTransform:'uppercase', letterSpacing:1, fontWeight:600 }}/>
              </div>
              <div style={{ flex:1 }}>
                <div className="input-label">Bonus Points</div>
                <input className="input-field" type="number" placeholder="50" value={newPromo.reward_pts}
                  onChange={e=>setNewPromo(p=>({...p,reward_pts:e.target.value}))} style={{ marginTop:4 }}/>
              </div>
            </div>
            <div>
              <div className="input-label">Description (optional)</div>
              <input className="input-field" placeholder="e.g. Summer special" value={newPromo.description}
                onChange={e=>setNewPromo(p=>({...p,description:e.target.value}))} style={{ marginTop:4 }}/>
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <div style={{ flex:1 }}>
                <div className="input-label">Expires (optional)</div>
                <input className="input-field" type="date" value={newPromo.expires_at}
                  onChange={e=>setNewPromo(p=>({...p,expires_at:e.target.value}))} style={{ marginTop:4 }}/>
              </div>
              <div style={{ flex:1 }}>
                <div className="input-label">Max uses (optional)</div>
                <input className="input-field" type="number" placeholder="Unlimited" value={newPromo.max_uses}
                  onChange={e=>setNewPromo(p=>({...p,max_uses:e.target.value}))} style={{ marginTop:4 }}/>
              </div>
            </div>
            <button onClick={createPromo} disabled={promoLoading||!newPromo.code||!newPromo.reward_pts} className="btn-primary"
              style={{ opacity:!newPromo.code||!newPromo.reward_pts?0.5:1 }}>
              {promoLoading ? '…' : '+ Create Promo Code'}
            </button>
          </div>
        </div>

        {/* Existing codes */}
        <div style={{ fontSize:12, fontWeight:500, color:'#888', textTransform:'uppercase', letterSpacing:0.4, marginBottom:10 }}>Active Codes</div>
        {promoLoading && <div style={{ textAlign:'center', color:'#aaa', padding:20 }}>Loading…</div>}
        {promos.map(p => (
          <div key={p.id} className="card" style={{ marginBottom:8, opacity: p.active ? 1 : 0.5 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
              <div>
                <div style={{ fontFamily:'monospace', fontSize:18, fontWeight:700, color:'var(--dark)', letterSpacing:1 }}>{p.code}</div>
                <div style={{ fontSize:13, color:'var(--green)', fontWeight:500, marginTop:2 }}>+{p.reward_pts} points</div>
                {p.description && <div style={{ fontSize:12, color:'#888', marginTop:1 }}>{p.description}</div>}
                <div style={{ display:'flex', gap:12, marginTop:4, fontSize:11, color:'#aaa' }}>
                  <span>Used: {p.uses}{p.max_uses ? `/${p.max_uses}` : ''}</span>
                  {p.expires_at && <span>Expires: {new Date(p.expires_at).toLocaleDateString()}</span>}
                </div>
              </div>
              <button onClick={()=>togglePromo(p)} style={{
                padding:'6px 14px', borderRadius:20, fontSize:12, fontWeight:500, border:'none', cursor:'pointer',
                background: p.active ? '#fde8e8' : 'var(--light)',
                color: p.active ? 'var(--danger)' : 'var(--green)'
              }}>
                {p.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
        {!promoLoading && promos.length === 0 && (
          <div style={{ textAlign:'center', color:'#aaa', padding:20 }}>No promo codes yet</div>
        )}
      </div>
    </div>
  )

  // ── HISTORY VIEW ─────────────────────────────────────────
  if (view === 'history') return (
    <div className="screen fade-up">
      <div style={{ background:'#111', padding:'16px 20px', display:'flex', alignItems:'center', gap:12 }}>
        <button onClick={()=>setView('dashboard')} style={{ background:'rgba(255,255,255,0.15)', border:'none', borderRadius:8, padding:'8px 16px', color:'#fff', fontSize:13, cursor:'pointer' }}>← Back</button>
        <div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:18, color:'#fff' }}>{historyUser}</div>
          <div style={{ fontSize:11, color:'rgba(255,255,255,0.5)' }}>Transaction history</div>
        </div>
      </div>
      <div style={{ padding:'16px' }}>
        {historyLoading && <div style={{ textAlign:'center', color:'#aaa', padding:20 }}>Loading…</div>}
        {!historyLoading && historyTxns.length === 0 && (
          <div style={{ textAlign:'center', color:'#aaa', padding:20 }}>No transactions yet</div>
        )}
        {!historyLoading && historyTxns.map((t,i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', background:'#fff', borderRadius:12, marginBottom:8, border:'0.5px solid rgba(0,0,0,0.06)' }}>
            <div style={{
              width:40, height:40, borderRadius:'50%', flexShrink:0,
              background: t.points > 0 ? '#e8f5e8' : '#fde8e8',
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:18
            }}>
              {t.type==='earn' ? '⬆️' : t.type==='redeem' ? '🎁' : t.type==='bonus' ? '🎉' : '↔️'}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:500, color:'var(--dark)' }}>{t.note || t.type}</div>
              <div style={{ fontSize:11, color:'#aaa', marginTop:2 }}>{formatTime(t.created_at)}</div>
            </div>
            <div style={{ fontSize:14, fontWeight:600, color: t.points > 0 ? 'var(--green)' : 'var(--danger)' }}>
              {t.points > 0 ? '+' : ''}{t.points} pts
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  // ── SCANNER ───────────────────────────────────────────────
  if (view === 'scanner') return (
    <div style={{ height:'100dvh', display:'flex', flexDirection:'column', background:'#000' }}>
      <div style={{ background:'#111', padding:'16px 20px', display:'flex', alignItems:'center', gap:12, flexShrink:0, zIndex:10 }}>
        <button onClick={()=>setView('dashboard')} style={{ background:'rgba(255,255,255,0.15)', border:'none', borderRadius:8, padding:'8px 16px', color:'#fff', fontSize:13, cursor:'pointer' }}>
          ← Back
        </button>
        <div style={{ fontFamily:'var(--font-display)', fontSize:18, color:'#fff' }}>Scan Customer QR</div>
      </div>
      {loading
        ? <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', background:'#111' }}>
            <div style={{ color:'#fff', fontSize:15 }}>Loading customer…</div>
          </div>
        : <QRScannerCamera onScan={handleQRScan} onClose={()=>setView('dashboard')}/>
      }
    </div>
  )

  // ── CUSTOMER ──────────────────────────────────────────────
  if (view === 'customer' && customer) return (
    <div className="screen fade-up">
      <div style={{ background:'#111', padding:'16px 20px', display:'flex', alignItems:'center', gap:12 }}>
        <button onClick={()=>{ setView('dashboard'); setCustomer(null) }} style={{ background:'rgba(255,255,255,0.15)', border:'none', borderRadius:8, padding:'8px 16px', color:'#fff', fontSize:13, cursor:'pointer' }}>
          ← Back
        </button>
        <div style={{ fontFamily:'var(--font-display)', fontSize:18, color:'#fff' }}>Customer Scanned</div>
      </div>
      <div style={{ padding:16 }}>
        {/* Customer info */}
        <div className="card" style={{ marginBottom:16 }}>
          {/* Birthday banner */}
          {customer.isBirthday && (
            <div style={{ background:'linear-gradient(135deg, #f5e6c0, #fdf3d8)', borderRadius:12, padding:'14px 16px', marginBottom:14, border:'1.5px solid var(--gold)', textAlign:'center' }}>
              <div style={{ fontSize:28, marginBottom:4 }}>🎂</div>
              <div style={{ fontFamily:'var(--font-display)', fontSize:17, color:'var(--dark)' }}>It's {customer.name.split(' ')[0]}'s Birthday!</div>
              <div style={{ fontSize:13, color:'#7a5c10', marginTop:4 }}>They get a free reward today 🎁</div>
              <button
                onClick={()=>redeemReward({name:'Birthday reward', pts:0})}
                disabled={loading}
                style={{ marginTop:10, background:'var(--gold)', color:'var(--dark)', border:'none', borderRadius:8, padding:'8px 20px', fontSize:13, fontWeight:600, cursor:'pointer', width:'100%' }}
              >
                ✓ Give birthday reward (free)
              </button>
            </div>
          )}

          {/* Unique ID + masked contact */}
          <div style={{ background:'var(--light)', borderRadius:10, padding:'10px 14px', marginBottom:14, display:'flex', gap:16, fontSize:12 }}>
            <div><span style={{ color:'#aaa' }}>ID: </span><span style={{ fontWeight:600, color:'var(--dark)', fontFamily:'monospace' }}>{shortId(customer.id)}</span></div>
            {customer.email && <div><span style={{ color:'#aaa' }}>Email: </span><span style={{ color:'var(--dark)' }}>{maskEmail(customer.email)}</span></div>}
            {customer.phone && <div><span style={{ color:'#aaa' }}>Phone: </span><span style={{ color:'var(--dark)' }}>{maskPhone(customer.phone)}</span></div>}
          </div>

          {/* Pending reward banner */}
          {customer.pendingReward && (
            <div style={{ background:'var(--gold-light)', borderRadius:10, padding:'12px 14px', marginBottom:16, border:'1px solid var(--gold)', textAlign:'center' }}>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--dark)' }}>🎁 Reward to redeem:</div>
              <div style={{ fontSize:16, fontWeight:600, color:'var(--green)', marginTop:4 }}>{customer.pendingReward.reward_name}</div>
              <button
                onClick={()=>redeemPendingReward(customer.pendingReward)}
                disabled={loading}
                style={{ marginTop:10, background:'var(--green)', color:'#fff', border:'none', borderRadius:8, padding:'8px 20px', fontSize:13, fontWeight:500, cursor:'pointer', width:'100%' }}
              >
                ✓ Confirm redemption
              </button>
            </div>
          )}
          <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:18 }}>
            <div style={{ width:54, height:54, borderRadius:'50%', background:'var(--green)', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontFamily:'var(--font-display)', fontSize:24, flexShrink:0 }}>
              {customer.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight:600, fontSize:19 }}>{customer.name}</div>
              <div style={{ fontSize:13, color:'#888', marginTop:2 }}>
                {customer.points.toLocaleString()} pts · {customer.tier === 'gold' ? '★ Gold' : customer.tier === 'regular' ? '⭐ Regular' : 'Member'}
              </div>
            </div>
          </div>

          <div className="input-label" style={{ marginBottom:8 }}>Purchase amount ($)</div>
          <div style={{ display:'flex', gap:8 }}>
            <input
              className="input-field"
              type="number"
              inputMode="decimal"
              placeholder="e.g. 7.50"
              value={addAmt}
              onChange={e=>setAddAmt(e.target.value)}
              style={{ flex:1 }}
              autoFocus
            />
            <button
              onClick={addPoints}
              disabled={loading||!addAmt}
              style={{ background:'var(--green)', color:'#fff', border:'none', borderRadius:'var(--radius-sm)', padding:'0 20px', fontSize:14, fontWeight:500, cursor:'pointer', opacity:!addAmt||loading?0.5:1 }}
            >
              {loading ? '…' : 'Add'}
            </button>
          </div>
          {addAmt && parseFloat(addAmt) > 0 && (
            <div style={{ fontSize:13, color:'var(--green)', marginTop:10, fontWeight:500, background:'var(--light)', padding:'8px 12px', borderRadius:8 }}>
              +{Math.round(parseFloat(addAmt) * (TIER_RATE[customer.tier]??5))} points will be added to {customer.name.split(' ')[0]}'s account
            </div>
          )}
        </div>

        {/* Redeem section */}
        <div style={{ fontSize:12, fontWeight:500, color:'#888', textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>
          Ask customer — what would they like to redeem?
        </div>
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
          {REWARDS.map(r => {
            const canRedeem = customer.points >= r.pts
            return (
              <button key={r.name} onClick={()=>canRedeem&&!loading&&redeemReward(r)} disabled={!canRedeem||loading} style={{
                display:'flex', justifyContent:'space-between', alignItems:'center',
                padding:'14px 16px', borderRadius:12,
                border: canRedeem ? '1px solid var(--green)' : '0.5px solid rgba(0,0,0,0.06)',
                background: canRedeem ? '#fff' : '#f9f9f9',
                color: canRedeem ? 'var(--dark)' : '#ccc',
                fontSize:14, cursor: canRedeem ? 'pointer' : 'default',
                transition:'all 0.15s'
              }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  {canRedeem && <span style={{ color:'var(--green)', fontSize:16 }}>●</span>}
                  <span style={{ fontWeight: canRedeem ? 600 : 400 }}>{r.name}</span>
                </div>
                <span style={{ fontSize:12, color: canRedeem ? 'var(--green)' : '#ddd', fontWeight:500 }}>
                  {canRedeem ? `${r.pts} pts ✓` : `${r.pts} pts`}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )

  // ── DASHBOARD ─────────────────────────────────────────────
  return (
    <div className="screen fade-up">
      <div style={{ background:'#111', padding:'20px', color:'#fff', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:22 }}>Haifa Dashboard</div>
          <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginTop:2 }}>Admin · {profile?.name}</div>
        </div>
        <div style={{ display:'flex', gap:14, alignItems:'center' }}>
          <button onClick={fetchStats} style={{ fontSize:18, color:'rgba(255,255,255,0.5)', background:'none', border:'none', cursor:'pointer' }}>↻</button>
          <button onClick={signOut} style={{ fontSize:12, color:'rgba(255,255,255,0.5)', background:'none', border:'none', cursor:'pointer' }}>Sign out</button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, padding:'16px 16px 0' }}>
        {[
          {label:'Customers',        value:stats.customers},
          {label:'Points issued',    value:stats.pointsIssued.toLocaleString()},
          {label:'Rewards redeemed', value:stats.redeemed},
          {label:'Gold members',     value:stats.goldMembers},
        ].map(s=>(
          <div key={s.label} style={{ background:'#fff', borderRadius:'var(--radius)', padding:'12px 14px', border:'0.5px solid rgba(0,0,0,0.08)' }}>
            <div style={{ fontSize:10, color:'#999', textTransform:'uppercase', letterSpacing:0.4, marginBottom:4 }}>{s.label}</div>
            <div style={{ fontFamily:'var(--font-display)', fontSize:26, color:'var(--dark)' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div style={{ padding:'16px', display:'flex', flexDirection:'column', gap:10 }}>
        <button onClick={()=>setView('scanner')} className="btn-primary" style={{ padding:'16px', fontSize:16, display:'flex', alignItems:'center', justifyContent:'center', gap:10 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1"/>
            <rect x="14" y="3" width="7" height="7" rx="1"/>
            <rect x="3" y="14" width="7" height="7" rx="1"/>
            <path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3"/>
          </svg>
          Scan Customer QR
        </button>
        <button onClick={()=>setView('orders')} style={{ padding:'14px', fontSize:15, display:'flex', alignItems:'center', justifyContent:'center', gap:10, background:'var(--green)', color:'#fff', border:'none', borderRadius:'var(--radius)', cursor:'pointer', fontWeight:500 }}>
          📋 Order Management
        </button>
        <button onClick={openPromos} style={{ padding:'14px', fontSize:15, display:'flex', alignItems:'center', justifyContent:'center', gap:10, background:'var(--gold)', color:'var(--dark)', border:'none', borderRadius:'var(--radius)', cursor:'pointer', fontWeight:500 }}>
          🏷️ Manage Promo Codes
        </button>
      </div>

      {/* Recent */}
      <div className="section-title">Recent activity</div>
      <div style={{ padding:'0 16px' }}>
        {recent.length===0 && <div style={{ fontSize:13, color:'#aaa', padding:'12px 0' }}>No transactions yet</div>}
        {recent.map((t,i)=>(
          <button key={i} onClick={()=>openHistory(t)} style={{ display:'flex', alignItems:'center', padding:'11px 0', borderBottom:'0.5px solid rgba(0,0,0,0.06)', gap:10, width:'100%', background:'none', border:'none', cursor:'pointer', textAlign:'left' }}>
            <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--light)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:500, color:'var(--green)', flexShrink:0 }}>
              {t.profiles?.name?.split(' ').map(n=>n[0]).join('').slice(0,2)??'?'}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:500 }}>{t.profiles?.name??'Unknown'}</div>
              <div style={{ fontSize:11, color:'#aaa' }}>{t.note}</div>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
              <div style={{ fontSize:13, fontWeight:500, color:t.points>0?'var(--green)':'var(--danger)' }}>
                {t.points>0?'+':''}{t.points} pts
              </div>
              <span style={{ fontSize:12, color:'#ccc' }}>›</span>
            </div>
          </button>
        ))}
        <div style={{ height:20 }}/>
      </div>
    </div>
  )
}
