import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../supabase'

const TIERS = [
  {
    id:'free', name:'Member', price:'Free', monthly:0,
    rate:'15 pts per $1',
    asapWaivers: 0,
    perks:[
      '15 pts per $1 spent',
      'Birthday cookie reward',
      'Referral bonuses',
      'Mobile ordering',
      'Full rewards catalog',
      'Order history',
    ],
    color:'#888'
  },
  {
    id:'regular', name:'Regular', price:'$4.99/mo', monthly:4.99,
    rate:'18 pts per $1',
    asapWaivers: 1,
    perks:[
      '18 pts per $1 spent',
      '1 free bagel every month',
      'Birthday free drink',
      'Double points every Tuesday',
      '1 free ASAP fee waiver per week',
      'Member-exclusive offers',
      'Referral bonuses',
    ],
    color:'#4a7c4a'
  },
  {
    id:'gold', name:'Gold ★', price:'$9.99/mo', monthly:9.99,
    rate:'22 pts per $1',
    asapWaivers: 3,
    perks:[
      '22 pts per $1 spent',
      '1 free drink every month',
      'Birthday milk cake',
      'Double points every Tuesday',
      '3 free ASAP fee waivers per week',
      'Free size upgrade once per week',
      'Early seasonal access',
      'Priority pickup queue',
      'Priority customer support',
      'Exclusive Gold badge',
    ],
    color:'#c9a84c'
  }
]

// Detect platform for payment
function detectPaymentPlatform() {
  const ua = navigator.userAgent.toLowerCase()
  if (/iphone|ipad/.test(ua)) return 'apple'
  if (/android/.test(ua)) return 'google'
  return 'card'
}

function PaymentSheet({ tier, onClose, onSuccess }) {
  const [processing, setProcessing] = useState(false)
  const [payMethod,  setPayMethod ] = useState(detectPaymentPlatform())
  const [card,       setCard      ] = useState({ number:'', expiry:'', cvv:'', name:'' })
  const [saveCard,   setSaveCard  ] = useState(false)

  const platform = detectPaymentPlatform()

  async function pay() {
    if (payMethod === 'card') {
      if (!card.number || !card.expiry || !card.cvv || !card.name) {
        alert('Please fill in all card details'); return
      }
    }
    setProcessing(true)
    // Demo: simulate payment success
    setTimeout(() => { setProcessing(false); onSuccess() }, 1500)
  }

  const PAY_OPTIONS = [
    platform === 'apple'  ? { id:'apple',  label:'Apple Pay',  icon:<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>, bg:'#000' }
    : null,
    platform === 'google' ? { id:'google', label:'Google Pay', icon:<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>, bg:'#4285f4' }
    : null,
    { id:'card', label:'Credit / Debit Card', icon:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>, bg:'var(--green)' }
  ].filter(Boolean)

  return (
    <div className="modal-overlay">
      <div className="modal-sheet">
        <div className="modal-handle"/>

        <div style={{ textAlign:'center', marginBottom:18 }}>
          <div style={{ fontSize:32, marginBottom:6 }}>{tier.id==='gold'?'★':'⭐'}</div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:22 }}>{tier.name} Membership</div>
          <div style={{ fontSize:14, color:'var(--green)', fontWeight:600, marginTop:4 }}>{tier.price} · billed monthly</div>
        </div>

        <div style={{ background:'var(--light)', borderRadius:12, padding:'12px 14px', marginBottom:18 }}>
          {tier.perks.slice(0,5).map(p=>(
            <div key={p} style={{ display:'flex', gap:8, fontSize:13, color:'var(--dark)', padding:'3px 0' }}>
              <span style={{ color:'var(--green)', flexShrink:0 }}>✓</span>{p}
            </div>
          ))}
        </div>

        {/* Payment method selector */}
        <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Payment method</div>
        <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:16 }}>
          {PAY_OPTIONS.map(opt => (
            <button key={opt.id} onClick={()=>setPayMethod(opt.id)} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', borderRadius:12, border: payMethod===opt.id ? '2px solid var(--green)' : '1px solid rgba(0,0,0,0.1)', background: payMethod===opt.id ? 'var(--light)' : '#fff', cursor:'pointer', color: payMethod===opt.id ? 'var(--green)' : 'var(--dark)', fontWeight: payMethod===opt.id ? 600 : 400, fontSize:14 }}>
              {opt.icon}
              {opt.label}
              {payMethod===opt.id && <span style={{ marginLeft:'auto' }}>✓</span>}
            </button>
          ))}
        </div>

        {/* Card fields */}
        {payMethod === 'card' && (
          <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:16 }}>
            <input placeholder="Cardholder name" value={card.name} onChange={e=>setCard(c=>({...c,name:e.target.value}))} className="input-field" style={{ marginTop:0 }}/>
            <input placeholder="Card number" value={card.number} onChange={e=>setCard(c=>({...c,number:e.target.value.replace(/\D/g,'').slice(0,16)}))} className="input-field" style={{ marginTop:0, letterSpacing:2 }}/>
            <div style={{ display:'flex', gap:8 }}>
              <input placeholder="MM/YY" value={card.expiry} onChange={e=>setCard(c=>({...c,expiry:e.target.value}))} className="input-field" style={{ marginTop:0, flex:1 }}/>
              <input placeholder="CVV" value={card.cvv} onChange={e=>setCard(c=>({...c,cvv:e.target.value.replace(/\D/g,'').slice(0,4)}))} className="input-field" style={{ marginTop:0, flex:1 }}/>
            </div>
            <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, color:'#666', cursor:'pointer' }}>
              <input type="checkbox" checked={saveCard} onChange={e=>setSaveCard(e.target.checked)} style={{ width:16, height:16 }}/>
              Save card for future purchases
            </label>
          </div>
        )}

        <button onClick={pay} disabled={processing} style={{
          width:'100%', padding:'16px', borderRadius:14, border:'none',
          background: payMethod==='apple'?'#000':payMethod==='google'?'#4285f4':'var(--green)',
          color:'#fff', fontSize:16, fontWeight:600, cursor:'pointer',
          display:'flex', alignItems:'center', justifyContent:'center', gap:8,
          opacity: processing ? 0.7 : 1
        }}>
          {processing ? 'Processing…' : payMethod==='apple' ? <><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg> Pay with Apple Pay</> : payMethod==='google' ? 'Pay with Google Pay' : `Subscribe · ${tier.price}`}
        </button>

        <button onClick={onClose} style={{ width:'100%', marginTop:10, padding:'13px', borderRadius:14, border:'0.5px solid #ddd', background:'#fff', fontSize:14, color:'#888', cursor:'pointer' }}>Cancel</button>
        <div style={{ textAlign:'center', fontSize:11, color:'#bbb', marginTop:10 }}>Cancel anytime · Secure payment · Renews monthly</div>
      </div>
    </div>
  )
}

// ── Tiers bottom sheet ────────────────────────────────────────
function TiersSheet({ tier, profile, onClose, onSelectTier }) {
  function getAsapWaiversRemaining(t) {
    const now = new Date()
    const day = now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - (day===0?6:day-1))
    monday.setHours(0,0,0,0)
    const weekKey = monday.toISOString().split('T')[0]
    const stored  = JSON.parse(localStorage.getItem(`asap_waivers_${profile?.id}_${weekKey}`) || '{}')
    const tierData = TIERS.find(t2=>t2.id===t)
    const max = tierData?.asapWaivers || 0
    return { remaining: Math.max(0, max-(stored.used||0)), max }
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e=>e.stopPropagation()}>
        <div className="modal-handle"/>
        <div style={{ fontFamily:'var(--font-display)', fontSize:22, marginBottom:4 }}>Choose your plan</div>
        <div style={{ fontSize:12, color:'#888', marginBottom:16 }}>Upgrade anytime · Cancel anytime</div>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {TIERS.map(t => {
            const isCurrent = t.id === tier
            const waivers   = getAsapWaiversRemaining(t.id)
            return (
              <div key={t.id} style={{
                background: isCurrent ? 'var(--light)' : '#fff',
                borderRadius:14,
                border: isCurrent ? `2px solid ${t.color}` : '0.5px solid rgba(0,0,0,0.08)',
                padding:'14px 16px',
                boxShadow: isCurrent ? `0 4px 16px ${t.color}22` : '0 1px 4px rgba(0,0,0,0.06)'
              }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <div>
                    <div style={{ fontWeight:700, fontSize:15, color: isCurrent ? t.color : 'var(--dark)' }}>
                      {t.name} {isCurrent && '✓'}
                    </div>
                    <div style={{ fontSize:11, color:'#888', marginTop:1 }}>{t.rate}</div>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontFamily:'var(--font-display)', fontSize:16, color:t.color, fontWeight:600 }}>{t.price}</div>
                    {t.asapWaivers>0 && <div style={{ fontSize:10, color:'#888', marginTop:1 }}>{t.asapWaivers} ASAP waiver{t.asapWaivers>1?'s':''}/wk</div>}
                  </div>
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:12 }}>
                  {t.perks.map(p=>(
                    <div key={p} style={{ display:'flex', gap:8, alignItems:'flex-start', fontSize:12, color:'#555' }}>
                      <span style={{ color:'var(--green)', flexShrink:0 }}>✓</span><span>{p}</span>
                    </div>
                  ))}
                </div>
                {isCurrent && t.asapWaivers>0 && (
                  <div style={{ background:'rgba(201,168,76,0.1)', borderRadius:10, padding:'7px 12px', marginBottom:10, fontSize:11, color:'#7a5c10' }}>
                    ⚡ {waivers.remaining} of {waivers.max} ASAP waivers remaining this week
                  </div>
                )}
                <button onClick={()=>onSelectTier(t)} disabled={isCurrent} style={{
                  width:'100%', padding:'11px', borderRadius:12, fontSize:13, fontWeight:600, border:'none',
                  background: isCurrent ? 'rgba(0,0,0,0.06)' : t.id==='gold' ? 'var(--gold)' : t.id==='free' ? '#888' : 'var(--green)',
                  color: isCurrent ? '#999' : t.id==='gold' ? 'var(--dark)' : '#fff',
                  cursor: isCurrent ? 'default' : 'pointer'
                }}>
                  {isCurrent ? 'Current plan' : t.id==='free' ? 'Switch to free' : `Upgrade — ${t.price}`}
                </button>
              </div>
            )
          })}
        </div>
        <div style={{ fontSize:11, color:'#aaa', textAlign:'center', marginTop:12 }}>Secure payment · Cancel anytime</div>
        <button onClick={onClose} style={{ width:'100%', marginTop:10, padding:'12px', borderRadius:12, border:'0.5px solid #ddd', background:'#fff', fontSize:14, color:'#888', cursor:'pointer' }}>Close</button>
      </div>
    </div>,
    document.body
  )
}

// ── Saved Cards sheet ─────────────────────────────────────────
function SavedCardsSheet({ userId, onClose }) {
  const [cards, setCards] = useState(() => JSON.parse(localStorage.getItem(`haifa_cards_${userId}`) || '[]'))
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name:'', number:'', expiry:'', cvv:'' })

  function saveCards(updated) {
    setCards(updated)
    localStorage.setItem(`haifa_cards_${userId}`, JSON.stringify(updated))
  }

  function getCardBrand(num) {
    if (num.startsWith('4')) return 'Visa'
    if (num.startsWith('5')) return 'Mastercard'
    if (num.startsWith('3')) return 'Amex'
    return 'Card'
  }

  function addCard() {
    if (!form.name || !form.number || !form.expiry || !form.cvv) { alert('Please fill all fields'); return }
    const last4 = form.number.slice(-4)
    const brand = getCardBrand(form.number)
    const newCard = { id: Date.now(), last4, brand, name: form.name, expiry: form.expiry }
    saveCards([...cards, newCard])
    setForm({ name:'', number:'', expiry:'', cvv:'' })
    setAdding(false)
  }

  function removeCard(id) {
    if (!window.confirm('Remove this card?')) return
    saveCards(cards.filter(c=>c.id!==id))
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e=>e.stopPropagation()}>
        <div className="modal-handle"/>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:20 }}>Saved Cards</div>
          <button onClick={onClose} style={{ background:'var(--light)', border:'none', borderRadius:'50%', width:32, height:32, cursor:'pointer', fontSize:15 }}>✕</button>
        </div>

        {cards.length===0 && !adding && (
          <div style={{ textAlign:'center', padding:'24px 0', color:'#aaa' }}>
            <div style={{ fontSize:36, marginBottom:8 }}>💳</div>
            <div style={{ fontSize:14 }}>No saved cards yet</div>
          </div>
        )}

        {cards.map(card=>(
          <div key={card.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'14px', background:'var(--light)', borderRadius:12, marginBottom:8 }}>
            <div style={{ width:44, height:30, background:'var(--green)', borderRadius:6, display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, color:'#fff', fontWeight:700 }}>{card.brand}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14, fontWeight:500 }}>•••• {card.last4}</div>
              <div style={{ fontSize:11, color:'#888', marginTop:1 }}>{card.name} · Expires {card.expiry}</div>
            </div>
            <button onClick={()=>removeCard(card.id)} style={{ background:'none', border:'none', color:'var(--danger)', fontSize:18, cursor:'pointer', padding:4 }}>✕</button>
          </div>
        ))}

        {adding && (
          <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:12 }}>
            <input placeholder="Cardholder name" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}
              style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit' }}/>
            <input placeholder="Card number" value={form.number} onChange={e=>setForm(f=>({...f,number:e.target.value.replace(/\D/g,'').slice(0,16)}))}
              style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit', letterSpacing:2 }}/>
            <div style={{ display:'flex', gap:8 }}>
              <input placeholder="MM/YY" value={form.expiry} onChange={e=>setForm(f=>({...f,expiry:e.target.value}))}
                style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit' }}/>
              <input placeholder="CVV" value={form.cvv} onChange={e=>setForm(f=>({...f,cvv:e.target.value.replace(/\D/g,'').slice(0,4)}))}
                style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit' }}/>
            </div>
            <div style={{ display:'flex', gap:8, marginTop:4 }}>
              <button onClick={addCard} style={{ flex:1, padding:'11px', borderRadius:12, background:'var(--green)', color:'#fff', border:'none', fontSize:13, fontWeight:600, cursor:'pointer' }}>Save Card</button>
              <button onClick={()=>setAdding(false)} style={{ flex:1, padding:'11px', borderRadius:12, background:'var(--light)', color:'#666', border:'none', fontSize:13, cursor:'pointer' }}>Cancel</button>
            </div>
          </div>
        )}

        {!adding && (
          <button onClick={()=>setAdding(true)} style={{ width:'100%', padding:'12px', borderRadius:12, border:'1.5px dashed rgba(0,0,0,0.15)', background:'#fff', fontSize:13, color:'#888', cursor:'pointer', marginTop:4 }}>
            + Add new card
          </button>
        )}
      </div>
    </div>,
    document.body
  )
}

// ── Haifa Wallet sheet ────────────────────────────────────────
function WalletSheet({ userId, onClose }) {
  const [balance, setBalance] = useState(() => parseFloat(localStorage.getItem(`haifa_wallet_${userId}`) || '0'))
  const [addingFunds, setAddingFunds] = useState(false)
  const [customAmount, setCustomAmount] = useState('')
  const QUICK_AMOUNTS = [10, 25, 50, 100]

  const txKey = `haifa_wallet_tx_${userId}`
  const [txHistory] = useState(() => JSON.parse(localStorage.getItem(txKey) || '[]'))

  function topUp(amount) {
    const newBal = parseFloat((balance + amount).toFixed(2))
    localStorage.setItem(`haifa_wallet_${userId}`, newBal.toFixed(2))
    const tx = { id: Date.now(), type:'topup', amount, date: new Date().toISOString(), label:`Added $${amount.toFixed(2)}` }
    const txs = [tx, ...txHistory].slice(0,20)
    localStorage.setItem(txKey, JSON.stringify(txs))
    setBalance(newBal)
    setAddingFunds(false)
    setCustomAmount('')
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e=>e.stopPropagation()}>
        <div className="modal-handle"/>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:20 }}>Haifa Wallet</div>
          <button onClick={onClose} style={{ background:'var(--light)', border:'none', borderRadius:'50%', width:32, height:32, cursor:'pointer', fontSize:15 }}>✕</button>
        </div>

        {/* Balance card */}
        <div style={{ background:'var(--dark)', borderRadius:16, padding:'24px 20px', marginBottom:16, textAlign:'center', color:'#fff' }}>
          <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:4, textTransform:'uppercase', letterSpacing:1 }}>Available Balance</div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:48, fontWeight:500, color:'var(--gold)' }}>${balance.toFixed(2)}</div>
          <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginTop:6 }}>Use at checkout as Haifa Wallet</div>
        </div>

        {!addingFunds ? (
          <button onClick={()=>setAddingFunds(true)} className="btn-primary" style={{ marginBottom:16 }}>
            + Add Funds
          </button>
        ) : (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>Select amount</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:10 }}>
              {QUICK_AMOUNTS.map(a=>(
                <button key={a} onClick={()=>topUp(a)} style={{ padding:'14px', borderRadius:12, border:'1.5px solid rgba(0,0,0,0.1)', background:'#fff', fontSize:16, fontWeight:600, color:'var(--green)', cursor:'pointer' }}>
                  ${a}
                </button>
              ))}
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <input placeholder="Custom amount" type="number" min="1" value={customAmount}
                onChange={e=>setCustomAmount(e.target.value)}
                style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit' }}/>
              <button onClick={()=>{ const n=parseFloat(customAmount); if(n>0) topUp(n) }} style={{ padding:'11px 16px', borderRadius:12, background:'var(--green)', color:'#fff', border:'none', fontSize:13, fontWeight:600, cursor:'pointer' }}>Add</button>
            </div>
            <button onClick={()=>setAddingFunds(false)} style={{ width:'100%', marginTop:8, padding:'11px', borderRadius:12, border:'0.5px solid #ddd', background:'#fff', fontSize:13, color:'#888', cursor:'pointer' }}>Cancel</button>
            <div style={{ fontSize:11, color:'#aaa', textAlign:'center', marginTop:8 }}>Demo mode — no real payment processed</div>
          </div>
        )}

        {/* Transaction history */}
        {txHistory.length>0 && (
          <>
            <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Recent activity</div>
            {txHistory.slice(0,5).map(tx=>(
              <div key={tx.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:'0.5px solid rgba(0,0,0,0.06)', fontSize:13 }}>
                <span style={{ color:'var(--dark)' }}>{tx.label}</span>
                <span style={{ fontWeight:600, color:tx.type==='topup'?'var(--green)':'var(--danger)' }}>+${tx.amount.toFixed(2)}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>,
    document.body
  )
}

function MenuItem({ icon, label, value, onClick, danger }) {
  return (
    <button onClick={onClick} style={{ display:'flex', alignItems:'center', padding:'14px 0', width:'100%', background:'none', border:'none', gap:12, cursor: onClick ? 'pointer' : 'default' }}>
      <span style={{ fontSize:18, width:24, textAlign:'center' }}>{icon}</span>
      <span style={{ flex:1, fontSize:14, color: danger ? 'var(--danger)' : 'var(--dark)', textAlign:'left' }}>{label}</span>
      {value && <span style={{ fontSize:12, color:'#888' }}>{value}</span>}
      {onClick && !danger && <span style={{ fontSize:14, color:'#ccc' }}>›</span>}
    </button>
  )
}

export default function AccountPage() {
  const { profile, refreshProfile, signOut } = useAuth()
  const { showToast } = useToast()
  const [showTiers,     setShowTiers]     = useState(false)
  const [showCards,     setShowCards]     = useState(false)
  const [showWallet,    setShowWallet]    = useState(false)
  const [paySheet,      setPaySheet]      = useState(null)
  const [promoInput,    setPromoInput]    = useState('')
  const [showPromo,     setShowPromo]     = useState(false)
  const [applyingPromo, setApplyingPromo] = useState(false)
  const walletBalance = parseFloat(localStorage.getItem(`haifa_wallet_${profile?.id}`) || '0')

  const tier = profile?.tier ?? 'free'
  const currentTier = TIERS.find(t=>t.id===tier)

  async function handleUpgrade(t) {
    if (t.id === tier) return showToast('Already on this plan')
    if (t.id === 'free') {
      // Downgrade — no payment needed
      await supabase.from('profiles').update({ tier:'free' }).eq('id', profile.id)
      await refreshProfile()
      showToast('Switched to free plan')
      setShowTiers(false)
      return
    }
    setPaySheet(t)
  }

  async function handlePaySuccess() {
    await supabase.from('profiles').update({ tier: paySheet.id }).eq('id', profile.id)
    await refreshProfile()
    showToast(`✓ Welcome to ${paySheet.name}!`)
    setPaySheet(null)
    setShowTiers(false)
  }

  function copyReferral() {
    navigator.clipboard.writeText(profile?.referral_code ?? '').catch(()=>{})
    showToast(`Copied! Share ${profile?.referral_code} for 100 pts each`)
  }

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase()
    if (!code) return
    setApplyingPromo(true)

    try {
      // ── Step 1: Check if user already used ANY referral/promo code ──
      const { data: alreadyUsed } = await supabase
        .from('used_promos')
        .select('id')
        .eq('user_id', profile.id)
        .limit(1)
        .maybeSingle()

      if (alreadyUsed) {
        showToast('You have already used a promo or referral code.')
        setApplyingPromo(false)
        return
      }

      // ── Step 2: Check if it's a café promo code ──
      const { data: promo } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('code', code)
        .eq('active', true)
        .maybeSingle()

      if (promo) {
        // Check expiry
        if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
          showToast('This promo code has expired.')
          setApplyingPromo(false)
          return
        }
        // Check max uses
        if (promo.max_uses !== null && promo.uses >= promo.max_uses) {
          showToast('This promo code has reached its limit.')
          setApplyingPromo(false)
          return
        }

        // Apply promo — add points, mark as used, increment counter
        await supabase.from('profiles').update({ points:(profile.points??0)+promo.reward_pts }).eq('id', profile.id)
        await supabase.from('transactions').insert({ user_id:profile.id, type:'bonus', points:promo.reward_pts, note:`Promo: ${promo.description || code}` })
        await supabase.from('used_promos').insert({ user_id:profile.id, code })
        await supabase.from('promo_codes').update({ uses: promo.uses+1 }).eq('id', promo.id)
        await refreshProfile()
        showToast(`✓ ${promo.reward_pts} bonus points added! (${promo.description || code}) 🎉`)
        setPromoInput(''); setShowPromo(false)
        setApplyingPromo(false)
        return
      }

      // ── Step 3: Check if it's a referral code from another user ──
      const { data: referrer } = await supabase
        .from('profiles')
        .select('id,name,points,referral_code')
        .eq('referral_code', code)
        .maybeSingle()

      if (referrer && referrer.id !== profile.id) {
        // Give both 100 pts
        await supabase.from('profiles').update({ points:(profile.points??0)+100 }).eq('id', profile.id)
        await supabase.from('profiles').update({ points:(referrer.points??0)+100 }).eq('id', referrer.id)
        await supabase.from('transactions').insert([
          { user_id:profile.id,   type:'bonus', points:100, note:`Referral from ${referrer.name}` },
          { user_id:referrer.id,  type:'bonus', points:100, note:`${profile.name} used your referral` },
        ])
        await supabase.from('used_promos').insert({ user_id:profile.id, code })
        await refreshProfile()
        showToast(`✓ 100 pts added! ${referrer.name} gets 100 too 🎉`)
        setPromoInput(''); setShowPromo(false)
        setApplyingPromo(false)
        return
      }

      // ── Nothing matched ──
      showToast('Invalid or expired code. Please check and try again.')
    } catch(e) {
      console.error('applyPromo error:', e)
      showToast('Something went wrong. Please try again.')
    }
    setApplyingPromo(false)
  }


  const initials = profile?.name?.split(' ').map(n=>n[0]).join('').toUpperCase().slice(0,2) ?? '?'

  // Birthday reward logic — compare DOB month/day with today
  const isBirthday = (() => {
    if (!profile?.birthday) return false
    const dob   = new Date(profile.birthday + 'T00:00:00')
    const today = new Date()
    return dob.getMonth() === today.getMonth() && dob.getDate() === today.getDate()
  })()
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || null)
  const [avatarLoading, setAvatarLoading] = useState(false)
  const fileInputRef = useRef(null)

  // Keep avatarUrl in sync with profile
  useEffect(() => { setAvatarUrl(profile?.avatar_url || null) }, [profile?.avatar_url])

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return showToast('Image must be under 2MB')
    setAvatarLoading(true)
    try {
      // Convert to base64 and save to profiles table (works without Storage bucket)
      const reader = new FileReader()
      reader.onload = async (ev) => {
        const dataUrl = ev.target.result
        // Save to Supabase profiles table directly as base64
        if (!profile?.id) { showToast('Please sign in again'); setAvatarLoading(false); return }
        const { error } = await supabase
          .from('profiles')
          .update({ avatar_url: dataUrl })
          .eq('id', profile.id)
        if (error) { showToast('Failed to save photo'); setAvatarLoading(false); return }
        setAvatarUrl(dataUrl)
        await refreshProfile()
        showToast('Profile photo saved! ✓')
        setAvatarLoading(false)
      }
      reader.readAsDataURL(file)
    } catch { showToast('Failed to save photo'); setAvatarLoading(false) }
  }

  return (
    <div className="screen fade-up">
      {paySheet    && <PaymentSheet tier={paySheet} onClose={()=>setPaySheet(null)} onSuccess={handlePaySuccess}/>}
      {showTiers   && <TiersSheet tier={tier} profile={profile} onClose={()=>setShowTiers(false)} onSelectTier={t=>{ setShowTiers(false); handleUpgrade(t) }}/>}
      {showCards   && <SavedCardsSheet userId={profile?.id} onClose={()=>setShowCards(false)}/>}
      {showWallet  && <WalletSheet userId={profile?.id} onClose={()=>setShowWallet(false)}/>}

      {/* Header */}
      <div style={{ background:'var(--dark)', padding:'24px 20px 32px', display:'flex', flexDirection:'column', alignItems:'center', gap:10, color:'#fff' }}>
        {/* Avatar with edit button */}
        <div style={{ position:'relative' }}>
          <div style={{ width:72, height:72, borderRadius:'50%', overflow:'hidden', background:'var(--mid)', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'var(--font-display)', fontSize:24, fontWeight:500, border:'2px solid rgba(255,255,255,0.2)' }}>
            {avatarUrl
              ? <img src={avatarUrl} alt="avatar" style={{ width:'100%', height:'100%', objectFit:'cover' }}/>
              : initials
            }
          </div>
          <button
            onClick={()=>!avatarLoading && fileInputRef.current?.click()}
            style={{ position:'absolute', bottom:0, right:0, width:26, height:26, borderRadius:'50%', background:'var(--gold)', border:'2px solid var(--dark)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', fontSize:12 }}
          >{avatarLoading ? '…' : '📷'}</button>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display:'none' }}/>
        </div>
        <div style={{ fontFamily:'var(--font-display)', fontSize:22 }}>{profile?.name}</div>
        <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)' }}>{profile?.email}</div>
      </div>

      {/* Birthday banner — shown above membership card, separate margin */}
      {isBirthday && (
        <div style={{ margin:'16px 16px 0', background:'linear-gradient(135deg, #f5e6c0, #fdf3d8)', borderRadius:'var(--radius)', padding:'18px 16px', border:'0.5px solid var(--gold)', textAlign:'center' }}>
          <div style={{ fontSize:32, marginBottom:6 }}>🎂</div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:18, color:'var(--dark)' }}>Happy Birthday, {profile?.name?.split(' ')[0]}!</div>
          <div style={{ fontSize:13, color:'#7a5c10', marginTop:6 }}>You have a free reward waiting at the counter 🎁</div>
        </div>
      )}

      {/* Membership card — negative margin only when no birthday banner */}
      <div style={{ margin: isBirthday ? '12px 16px 0' : '-16px 16px 0' }}>
        <div style={{ background: tier==='gold' ? 'var(--gold-light)' : 'var(--light)', borderRadius:'var(--radius)', padding:'14px 16px', border:`0.5px solid ${currentTier.color}30`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:13, fontWeight:500, color:'var(--dark)' }}>{currentTier.name} Membership</div>
            <div style={{ fontSize:11, color:'#888', marginTop:2 }}>{currentTier.rate}</div>
          </div>
          <div style={{ background:currentTier.color, color: tier==='gold' ? 'var(--dark)' : '#fff', fontSize:11, fontWeight:500, padding:'4px 12px', borderRadius:20 }}>
            {currentTier.price}
          </div>
        </div>
      </div>

      {/* Account section */}
      <div className="section-title">Account</div>
      <div className="card" style={{ margin:'0 16px', padding:'4px 16px' }}>
        <MenuItem icon="🎁" label="Your referral code" value={profile?.referral_code} onClick={copyReferral}/>
        <div className="divider"/>
        <MenuItem icon="🏷️" label="Enter promo or referral code" onClick={()=>setShowPromo(!showPromo)}/>
        {showPromo && (
          <div style={{ paddingBottom:12 }} className="fade-up">
            <div style={{ display:'flex', gap:8, marginTop:4 }}>
              <input
                className="input-field"
                placeholder="e.g. ABC123"
                value={promoInput}
                onChange={e=>setPromoInput(e.target.value.toUpperCase())}
                style={{ flex:1, padding:'10px 12px', fontSize:14, textTransform:'uppercase', letterSpacing:1 }}
              />
              <button onClick={applyPromo} disabled={applyingPromo} style={{
                background:'var(--green)', color:'#fff', border:'none', borderRadius:'var(--radius-sm)',
                padding:'0 16px', fontSize:13, fontWeight:500, cursor:'pointer'
              }}>
                {applyingPromo ? '…' : 'Apply'}
              </button>
            </div>
            <div style={{ fontSize:11, color:'#aaa', marginTop:6 }}>Enter a friend's referral code or a café promo code. Can only be used once.</div>
          </div>
        )}
        <div className="divider"/>
        <MenuItem icon="🎂" label="Birthday" value={
          profile?.birthday
            ? new Date(profile.birthday + 'T00:00:00').toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric'})
            : 'Not set'
        }/>
        <div className="divider"/>
      </div>

      {/* Membership section */}
      <div className="section-title">Membership</div>
      <div className="card" style={{ margin:'0 16px', padding:'4px 16px' }}>
        <MenuItem icon="⭐" label="Upgrade plan" onClick={()=>setShowTiers(true)}/>
        {tier!=='free' && (
          <>
            <div className="divider"/>
            <MenuItem icon="🔄" label="Manage subscription" onClick={()=>showToast('Contact us at haifacafe.ca to manage your subscription')}/>
          </>
        )}
      </div>

      {/* Haifa Wallet section */}
      <div className="section-title">Haifa Wallet</div>
      <div className="card" style={{ margin:'0 16px', padding:'4px 16px' }}>
        <MenuItem
          icon="👜"
          label="Haifa Wallet"
          value={`$${walletBalance.toFixed(2)}`}
          onClick={()=>setShowWallet(true)}
        />
        <div className="divider"/>
        <div style={{ padding:'10px 0 6px', fontSize:11, color:'#aaa', lineHeight:1.5 }}>
          Store credit for faster checkout. Use at any time during ordering.
        </div>
      </div>

      {/* Payment section */}
      <div className="section-title">Payment</div>
      <div className="card" style={{ margin:'0 16px', padding:'4px 16px' }}>
        <MenuItem icon="💳" label="Saved cards" onClick={()=>setShowCards(true)}/>
      </div>

      {/* Sign out */}
      <div style={{ padding:'20px 16px 40px' }}>
        <button onClick={signOut} style={{ width:'100%', padding:'13px', borderRadius:'var(--radius)', border:'0.5px solid #ddd', fontSize:14, color:'#888', background:'#fff', cursor:'pointer' }}>
          Sign out
        </button>
      </div>
    </div>
  )
}
