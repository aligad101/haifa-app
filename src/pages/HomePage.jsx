import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'

// ── Points system (Tim Hortons style) ─────────────────────
// Free:    10 pts/$1 (same as Tim Hortons base rate)
// Regular: 12 pts/$1 (+20% bonus for $4.99/mo)
// Gold:    15 pts/$1 (+50% bonus for $9.99/mo)
//
// Reward cost logic: roughly 10pts = $0.10 value
// So 300pts ≈ $3 in free food (generous but sustainable)
// Customer needs to spend $30 on free tier to get 300pts

const REWARD_CATEGORIES = [
  {
    category: 'Drinks', icon: '☕',
    rewards: [
      { id:1,  name:'Free espresso',             pts:50,  icon:'☕', desc:'Single or double shot ($1.99-$3.49)' },
      { id:2,  name:'Free regular hot drink',    pts:150, icon:'☕', desc:'Americano, cappuccino, latte ($3.99-$5.99)' },
      { id:3,  name:'Free large hot drink',      pts:200, icon:'☕', desc:'Any hot drink large size (up to $6.99)' },
      { id:4,  name:'Free iced latte',           pts:200, icon:'🧋', desc:'Any iced latte regular ($6.50)' },
      { id:5,  name:'Free large iced latte',     pts:250, icon:'🧋', desc:'Any iced latte large ($8.25)' },
      { id:6,  name:'Free specialty iced drink', pts:300, icon:'🧋', desc:'Dubai choc, tiramisu, cookie butter ($7.50-$9.45)' },
      { id:7,  name:'Free refresher',            pts:200, icon:'🥤', desc:'Mint mojito, mango, strawberry ($6.50-$6.75)' },
      { id:8,  name:'Free Red Bull refresher',   pts:300, icon:'🥤', desc:'Mango or strawberry ($7.99)' },
    ]
  },
  {
    category: 'Food', icon: '🥐',
    rewards: [
      { id:9,  name:'Free plain croissant',   pts:50,  icon:'🥐', desc:'Freshly baked ($1.99)' },
      { id:10, name:'Free bagel',             pts:80,  icon:'🥯', desc:'Plain, cheese jalapeño, or everything ($2.99-$3.99)' },
      { id:11, name:'Free bagel with spread', pts:150, icon:'🥯', desc:'Bagel + cream cheese or labneh (up to $5.49)' },
      { id:12, name:'Free classic cookie',    pts:200, icon:'🍪', desc:'Classic or specialty ($6.75-$7.50)' },
      { id:13, name:'Free sandwich',          pts:400, icon:'🥪', desc:'Caprese, pastrami, or cold cut ($12.99-$14.99)' },
    ]
  },
  {
    category: 'Tea', icon: '🫖',
    rewards: [
      { id:14, name:'Free specialty tea',     pts:100, icon:'🫖', desc:'Karak or Kashmiri tea ($3.99)' },
    ]
  },
  {
    category: 'Treats', icon: '🎂',
    rewards: [
      { id:15, name:'Free milk cake',         pts:500, icon:'🎂', desc:'Coconut, Biscoff, or Pistachio ($12.99-$14.99)' },
    ]
  }
]

const ALL_REWARDS = REWARD_CATEGORIES.flatMap(c => c.rewards)
const TIER_RATE  = { free:15, regular:18, gold:22 }
const TIER_LABEL = { free:'Member', regular:'⭐ Regular', gold:'★ Gold' }

function PointsBar({ points }) {
  const sorted = [...ALL_REWARDS].sort((a,b)=>a.pts-b.pts)
  const next = sorted.find(r => r.pts > points)
  const prev = [...sorted].reverse().find(r => r.pts <= points)
  const pct  = next ? Math.round(((points-(prev?.pts??0))/(next.pts-(prev?.pts??0)))*100) : 100
  return (
    <div style={{ marginTop:14 }}>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'rgba(255,255,255,0.6)', marginBottom:6 }}>
        <span>{points} pts</span>
        <span>{next ? `${next.pts-points} away from next reward` : 'All rewards unlocked!'}</span>
      </div>
      <div style={{ background:'rgba(255,255,255,0.2)', borderRadius:4, height:5 }}>
        <div style={{ background:'var(--gold)', height:5, borderRadius:4, width:`${Math.min(pct,100)}%`, transition:'width 0.4s ease' }}/>
      </div>
    </div>
  )
}

export default function HomePage() {
  const { profile } = useAuth()
  const [openCat, setOpenCat] = useState('Drinks')
  const [refreshing, setRefreshing] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(true)
  const [showInfo,    setShowInfo   ] = useState(true)

  const { refreshProfile } = useAuth()
  const { unreadCount, markAllRead } = useNotifications()

  const points = profile?.points ?? 0
  const tier   = profile?.tier   ?? 'free'

  async function handleRefresh() {
    setRefreshing(true)
    await refreshProfile()
    setTimeout(() => setRefreshing(false), 600)
  }

  const firstName = profile?.name ? profile.name.split(' ')[0] : '...'
  const hour = new Date().getHours()
  const greeting = hour<12 ? 'Good morning' : hour<17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="screen fade-up">
      {/* Header */}
      <div style={{ background:'var(--dark)', padding:'20px 20px 28px', color:'#fff' }}>
        <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:2 }}>{greeting},</div>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:26, fontWeight:500 }}>{firstName} ✨</div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={markAllRead} style={{ position:'relative', background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:36, height:36, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'#fff' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              {unreadCount>0 && <div style={{ position:'absolute', top:-2, right:-2, background:'var(--danger)', borderRadius:'50%', width:16, height:16, fontSize:9, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff' }}>{unreadCount}</div>}
            </button>
            <button onClick={handleRefresh} style={{ background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:36, height:36, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'#fff', fontSize:16, transform: refreshing ? 'rotate(360deg)' : 'none', transition:'transform 0.5s' }}>↻</button>
          </div>
        </div>
      </div>

      {/* Points card */}
      <div style={{ margin:'-16px 16px 0', background:'var(--green)', borderRadius:'var(--radius)', padding:'18px 20px', color:'#fff', position:'relative', overflow:'hidden', border:'0.5px solid rgba(255,255,255,0.1)' }}>
        <div style={{ position:'absolute', right:-20, top:-20, width:100, height:100, borderRadius:'50%', background:'rgba(255,255,255,0.04)' }}/>
        <div style={{ fontSize:11, color:'rgba(255,255,255,0.6)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:4 }}>Your points</div>
        <div style={{ fontFamily:'var(--font-display)', fontSize:52, fontWeight:500, lineHeight:1 }}>{points.toLocaleString()}</div>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginTop:10 }}>
          <span style={{ background:'var(--gold)', color:'var(--dark)', fontSize:10, fontWeight:500, padding:'3px 10px', borderRadius:20 }}>{TIER_LABEL[tier]}</span>
          <span style={{ fontSize:11, color:'rgba(255,255,255,0.6)' }}>{TIER_RATE[tier]} pts per $1</span>
        </div>
        <PointsBar points={points}/>
      </div>

      {tier==='free' && showUpgrade && (
        <div style={{ margin:'16px 16px 0', background:'var(--gold-light)', borderRadius:'var(--radius)', padding:'12px 14px', display:'flex', alignItems:'center', gap:10, position:'relative' }}>
          <span style={{ fontSize:18 }}>⭐</span>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:12, fontWeight:500, color:'#7a5c10' }}>Upgrade for more points per $1</div>
            <div style={{ fontSize:11, color:'#a07820', marginTop:1 }}>Regular: 18pts/$1 · Gold: 22pts/$1</div>
          </div>
          <button onClick={()=>setShowUpgrade(false)} style={{ position:'absolute', top:8, right:10, background:'none', border:'none', cursor:'pointer', fontSize:14, color:'#a07820', lineHeight:1, padding:2 }}>✕</button>
        </div>
      )}

      {/* Info banner */}
      {showInfo && (
        <div style={{ margin:'16px 16px 0', background:'var(--light)', borderRadius:'var(--radius)', padding:'12px 14px', display:'flex', alignItems:'center', gap:10, position:'relative' }}>
          <span style={{ fontSize:18 }}>ℹ️</span>
          <div style={{ fontSize:12, color:'var(--dark)', flex:1, paddingRight:16 }}>
            Show your QR code to the barista to earn points or redeem a reward
          </div>
          <button onClick={()=>setShowInfo(false)} style={{ position:'absolute', top:8, right:10, background:'none', border:'none', cursor:'pointer', fontSize:14, color:'#888', lineHeight:1, padding:2 }}>✕</button>
        </div>
      )}

      {/* Rewards by category — display only, no redeem button */}
      <div className="section-title">Available rewards</div>
      <div style={{ display:'flex', flexDirection:'column', gap:8, padding:'0 16px' }}>
        {REWARD_CATEGORIES.map(cat => (
          <div key={cat.category}>
            <button onClick={()=>setOpenCat(openCat===cat.category ? null : cat.category)} style={{
              width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between',
              padding:'12px 14px', background:'#fff', borderRadius: openCat===cat.category ? '14px 14px 0 0' : 'var(--radius)',
              border:'0.5px solid rgba(0,0,0,0.08)', cursor:'pointer', transition:'border-radius 0.2s'
            }}>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ fontSize:20 }}>{cat.icon}</span>
                <span style={{ fontWeight:500, fontSize:14 }}>{cat.category}</span>
                <span style={{ fontSize:11, color:'#aaa' }}>{cat.rewards.filter(r=>points>=r.pts).length}/{cat.rewards.length} available</span>
              </div>
              <span style={{ fontSize:14, color:'#ccc', transform: openCat===cat.category ? 'rotate(90deg)' : 'none', transition:'transform 0.2s' }}>›</span>
            </button>

            {openCat===cat.category && cat.rewards.map((r, i) => {
              const canRedeem = points >= r.pts
              const isLast = i === cat.rewards.length - 1
              return (
                <div key={r.id} style={{
                  display:'flex', alignItems:'center', gap:12, padding:'11px 14px',
                  background:'#fff',
                  borderLeft:'0.5px solid rgba(0,0,0,0.08)',
                  borderRight:'0.5px solid rgba(0,0,0,0.08)',
                  borderBottom: isLast ? '0.5px solid rgba(0,0,0,0.08)' : '0.5px solid rgba(0,0,0,0.05)',
                  borderRadius: isLast ? '0 0 14px 14px' : 0
                }}>
                  <div style={{ width:38, height:38, background:'var(--light)', borderRadius:9, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>{r.icon}</div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:500 }}>{r.name}</div>
                    <div style={{ fontSize:11, color:'#aaa', marginTop:1 }}>{r.desc}</div>
                  </div>
                  {/* Status badge — NO redeem button */}
                  <div style={{
                    flexShrink:0, padding:'5px 12px', borderRadius:20, fontSize:11, fontWeight:500,
                    background: canRedeem ? 'var(--light)' : '#f0f0f0',
                    color: canRedeem ? 'var(--green)' : '#bbb'
                  }}>
                    {canRedeem ? '✓ Ready' : `${r.pts-points} away`}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div style={{ height:16 }}/>
    </div>
  )
}
