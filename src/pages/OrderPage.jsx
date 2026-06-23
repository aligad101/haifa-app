import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useNotifications } from '../context/NotificationContext'
import { supabase } from '../supabase'

const TIER_RATE = { free:15, regular:18, gold:22 }

// ── Cancellation policy ───────────────────────────────────────
const CANCEL_POLICY = {
  fullRefundWindowSecs: 120,   // 2 minutes
  afterWindowFee: 0.10,        // 10% fee
  preparingFee: 0.25,          // 25% fee during preparation
}

function getCancellationFee(order) {
  const secsSinceOrder = (Date.now() - new Date(order.created_at).getTime()) / 1000
  if (order.status === 'received') {
    if (secsSinceOrder <= CANCEL_POLICY.fullRefundWindowSecs) return { fee:0, refund:order.total, label:'Full refund' }
    const fee = order.total * CANCEL_POLICY.afterWindowFee
    return { fee, refund:order.total-fee, label:`10% fee — refund $${(order.total-fee).toFixed(2)}` }
  }
  if (order.status === 'preparing') {
    const fee = order.total * CANCEL_POLICY.preparingFee
    return { fee, refund:order.total-fee, label:`25% fee — refund $${(order.total-fee).toFixed(2)}` }
  }
  return { fee:order.total, refund:0, label:'No refund available' }
}
const PRIORITY_FEE = 2.00
const TAX_RATE = 0.05

// ── Item-specific add-ons ────────────────────────────────────
const ADDON_GROUPS = {
  espresso_addons: [
    { id:'a_milk', name:'Milk Alternative', price:0.50 },
    { id:'a_foam', name:'Cold Foam', price:1.00 },
  ],
  latte_addons: [
    { id:'a_esp',  name:'Extra Espresso', price:1.50 },
    { id:'a_milk', name:'Milk Alternative', price:0.50 },
    { id:'a_foam', name:'Cold Foam', price:1.00 },
    { id:'a_syrup',name:'Extra Syrup', price:0.50 },
    { id:'a_cb',   name:'Cookie Butter Drizzle', price:0.75 },
    { id:'a_car',  name:'Caramel Drizzle', price:0.75 },
    { id:'a_wc',   name:'White Choc Drizzle', price:0.75 },
    { id:'a_dc',   name:'Dark Choc Drizzle', price:0.75 },
  ],
  matcha_addons: [
    { id:'a_milk', name:'Milk Alternative', price:0.50 },
    { id:'a_foam', name:'Cold Foam', price:1.00 },
    { id:'a_syrup',name:'Extra Syrup', price:0.50 },
  ],
  refresher_addons: [
    { id:'a_rb',   name:'Upgrade to Redbull Base', price:3.00 },
  ],
  tea_addons: [
    { id:'a_milk', name:'Milk Alternative', price:0.50 },
    { id:'a_honey',name:'Honey', price:0.50 },
  ],
  no_addons: [],
}

const MENU = [
  { category:'Hot Drinks', icon:'☕', items:[
    { id:'h1',  name:'Espresso Single Shot',  price:1.99, addons:'espresso_addons' },
    { id:'h2',  name:'Espresso Double Shot',  price:3.49, addons:'espresso_addons' },
    { id:'h3',  name:'Americano',             price:3.99, sizes:{R:3.99,L:5.50}, addons:'latte_addons' },
    { id:'h4',  name:'Cappuccino',            price:4.50, sizes:{R:4.50,L:5.99}, addons:'latte_addons' },
    { id:'h5',  name:'Mocha',                 price:4.99, sizes:{R:4.99,L:6.50}, addons:'latte_addons' },
    { id:'h6',  name:'White Chocolate Mocha', price:4.99, sizes:{R:4.99,L:6.50}, addons:'latte_addons' },
    { id:'h7',  name:'Spanish Latte',         price:4.99, sizes:{R:4.99,L:6.50}, addons:'latte_addons' },
    { id:'h8',  name:'Latte',                 price:4.50, sizes:{R:4.50,L:5.99}, addons:'latte_addons', flavors:['Caramel','Vanilla','Hazelnut','Swiss Chocolate','White Chocolate','Pistachio'] },
    { id:'h9',  name:'Matcha Latte',          price:4.99, sizes:{R:4.99,L:6.50}, addons:'matcha_addons' },
    { id:'h10', name:'Chai Latte',            price:4.99, sizes:{R:4.99,L:6.50}, addons:'matcha_addons' },
  ]},
  { category:'Refreshers', icon:'🥤', items:[
    { id:'r1', name:'Mint Mojito',          price:6.50, addons:'refresher_addons' },
    { id:'r2', name:'Carbonated Refresher', price:6.75, sizes:{R:6.75,L:7.99}, addons:'refresher_addons', flavors:['Mango','Strawberry','Mixed Berry'] },
    { id:'r3', name:'Lemonade Refresher',   price:6.75, sizes:{R:6.75,L:7.99}, addons:'refresher_addons', flavors:['Mango','Strawberry','Mixed Berry'] },
    { id:'r4', name:'Redbull Refresher',    price:9.75, sizes:{R:9.75,L:10.99}, addons:'no_addons', flavors:['Mango','Strawberry','Mixed Berry'] },
  ]},
  { category:'Iced Drinks', icon:'🧋', items:[
    { id:'i1', name:'Iced Americano',        price:3.99, sizes:{R:3.99,L:5.50}, addons:'latte_addons' },
    { id:'i2', name:'Iced Latte',            price:6.50, sizes:{R:6.50,L:8.25}, addons:'latte_addons', flavors:['Caramel','Vanilla','Hazelnut','Swiss Chocolate','White Chocolate','Pistachio'] },
    { id:'i3', name:'Specialty Iced Latte',  price:7.50, sizes:{R:7.50,L:9.45}, addons:'latte_addons', flavors:['Dubai Chocolate','Tiramisu','Cinnamon Bun','Cookie Butter','Spice Brown Sugar'] },
    { id:'i4', name:'Iced Matcha Latte',     price:7.25, sizes:{R:7.25,L:8.75}, addons:'matcha_addons' },
    { id:'i5', name:'Specialty Iced Matcha', price:8.25, sizes:{R:8.25,L:9.75}, addons:'matcha_addons', flavors:['Strawberry','Mango','Coconut','White Chocolate','Blueberry','Banana','Rose'] },
    { id:'i6', name:'Iced Chai Latte',       price:6.50, sizes:{R:6.50,L:7.99}, addons:'matcha_addons' },
    { id:'i7', name:'Iced Spanish Latte',    price:6.50, sizes:{R:6.50,L:7.99}, addons:'latte_addons' },
  ]},
  { category:'Teas', icon:'🫖', items:[
    { id:'t1', name:'Tea',          price:1.50, addons:'tea_addons', flavors:['Green Tea','Earl Grey','Orange Pekoe','Peppermint','Chamomile','Lemon Ginger'] },
    { id:'t2', name:'Karak Tea',    price:3.99, addons:'tea_addons' },
    { id:'t3', name:'Kashmiri Tea', price:3.99, addons:'tea_addons' },
  ]},
  { category:'Food', icon:'🥐', items:[
    { id:'f1',  name:'Plain Croissant',       price:1.99, addons:'no_addons' },
    { id:'f2',  name:'Plain Bagel',           price:2.99, addons:'no_addons' },
    { id:'f3',  name:'Cheese Jalapeño Bagel', price:3.99, addons:'no_addons' },
    { id:'f4',  name:'Everything Bagel',      price:3.99, addons:'no_addons' },
    { id:'f5',  name:'Veggie Delight Bagel',  price:6.99, addons:'no_addons' },
    { id:'f6',  name:'EggBite Bagel',         price:7.99, addons:'no_addons' },
    { id:'f7',  name:'Pastrami Bagel',        price:9.99, addons:'no_addons' },
    { id:'f8',  name:'Classic Cookie',        price:4.99, addons:'no_addons' },
    { id:'f9',  name:'Specialty Cookie',      price:5.99, addons:'no_addons' },
    { id:'f10', name:'Caesar Salad',          price:7.50, addons:'no_addons' },
  ]},
  { category:'Sandwiches', icon:'🥪', items:[
    { id:'s1', name:'Caprese',        price:14.99, addons:'no_addons' },
    { id:'s2', name:'Pastrami',       price:15.50, addons:'no_addons' },
    { id:'s3', name:'Cold Cut Sammy', price:15.50, addons:'no_addons' },
    { id:'s4', name:'BBQ Chicken',    price:15.50, addons:'no_addons' },
  ]},
  { category:'Milk Cakes', icon:'🎂', items:[
    { id:'c1', name:'Coconut Milk Cake',   price:13.99, addons:'no_addons' },
    { id:'c2', name:'Biscoff Milk Cake',   price:15.50, addons:'no_addons' },
    { id:'c3', name:'Pistachio Milk Cake', price:15.50, addons:'no_addons' },
  ]},
]

const ALL_ITEMS = MENU.flatMap(c => c.items)

// ── Status config ─────────────────────────────────────────────
const STATUS_STEPS = ['received','preparing','ready','completed']
const STATUS_LABELS = { received:'Order Received', preparing:'Preparing', ready:'Ready for Pickup', completed:'Completed', cancelled:'Cancelled', expired:'Expired' }
const STATUS_ICONS  = { received:'📋', preparing:'👨‍🍳', ready:'✅', completed:'🎉', cancelled:'✕', expired:'⏰' }
const STATUS_COLORS = { received:'#b8860b', preparing:'#2d5a2d', ready:'var(--green)', completed:'#888', cancelled:'var(--danger)', expired:'#888' }

function timeAgo(ts) {
  const d = Date.now() - new Date(ts).getTime()
  if (d < 60000) return 'Just now'
  if (d < 3600000) return `${Math.floor(d/60000)}m ago`
  return `${Math.floor(d/3600000)}h ago`
}

// ── Order status tracker ──────────────────────────────────────
function OrderTracker({ order }) {
  const steps = STATUS_STEPS.filter(s => s !== 'cancelled' && s !== 'expired')
  const currentIdx = steps.indexOf(order.status)
  const isCancelled = order.status === 'cancelled' || order.status === 'expired'

  // Countdown for free cancel window
  const [secsLeft, setSecsLeft] = useState(() => {
    const elapsed = (Date.now() - new Date(order.created_at).getTime()) / 1000
    return Math.max(0, CANCEL_POLICY.fullRefundWindowSecs - elapsed)
  })
  useEffect(() => {
    if (order.status !== 'received' || secsLeft <= 0) return
    const t = setInterval(() => setSecsLeft(s => Math.max(0, s-1)), 1000)
    return () => clearInterval(t)
  }, [order.status])

  return (
    <div style={{ padding:'16px', background:'var(--light)', borderRadius:14, marginBottom:12 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
        <div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:20 }}>Order #{order.order_number}</div>
          <div style={{ fontSize:12, color:'#888', marginTop:2 }}>{timeAgo(order.created_at)}</div>
        </div>
        <div style={{ fontSize:22 }}>{STATUS_ICONS[order.status]}</div>
      </div>

      {isCancelled ? (
        <div style={{ textAlign:'center', padding:'10px', background:'#fde8e8', borderRadius:10, fontSize:13, color:'var(--danger)', fontWeight:500 }}>
          {order.status === 'cancelled' ? '✕ Order Cancelled' : '⏰ Order Expired'}
        </div>
      ) : (
        <>
          <div style={{ display:'flex', alignItems:'center', marginBottom:8 }}>
            {steps.map((step, i) => (
              <div key={step} style={{ display:'flex', alignItems:'center', flex: i < steps.length-1 ? 1 : 0 }}>
                <div style={{
                  width:28, height:28, borderRadius:'50%', flexShrink:0,
                  background: i <= currentIdx ? 'var(--green)' : '#e0e0e0',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:12, color:'#fff', fontWeight:700,
                  transition:'background 0.3s'
                }}>
                  {i < currentIdx ? '✓' : i === currentIdx ? '●' : ''}
                </div>
                {i < steps.length-1 && (
                  <div style={{ flex:1, height:3, background: i < currentIdx ? 'var(--green)' : '#e0e0e0', margin:'0 4px', transition:'background 0.3s' }}/>
                )}
              </div>
            ))}
          </div>
          <div style={{ fontSize:13, fontWeight:600, color:'var(--green)', textAlign:'center' }}>
            {STATUS_LABELS[order.status]}
          </div>
        </>
      )}

      {order.status === 'received' && secsLeft > 0 && (
        <div style={{ marginTop:8, background:'#e0f7ef', borderRadius:8, padding:'6px 10px', fontSize:12, color:'var(--green)', fontWeight:500 }}>
          ✓ Free cancellation: {Math.floor(secsLeft/60)}:{String(Math.floor(secsLeft%60)).padStart(2,'0')} remaining
        </div>
      )}
      {order.status === 'received' && secsLeft <= 0 && (
        <div style={{ marginTop:8, background:'#fff8e0', borderRadius:8, padding:'6px 10px', fontSize:12, color:'#b8860b', fontWeight:500 }}>
          ⚠ 10% cancellation fee now applies
        </div>
      )}
      <div style={{ marginTop:10, fontSize:12, color:'#888' }}>
        {order.items?.map(i => `${i.qty > 1 ? `${i.qty}× ` : ''}${i.name}${i.flavor ? ` (${i.flavor})` : ''}`).join(', ')}
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', marginTop:8, fontSize:13 }}>
        <span style={{ color:'#aaa' }}>{order.pickup_time}</span>
        <span style={{ fontWeight:600 }}>${order.total?.toFixed(2)}</span>
      </div>
    </div>
  )
}

// ── Customize modal ───────────────────────────────────────────
function CustomizeModal({ item, onAdd, onClose, isFav, onToggleFav }) {
  const [size,   setSize  ] = useState(item.sizes ? Object.keys(item.sizes)[0] : null)
  const [flavor, setFlavor] = useState(item.flavors ? item.flavors[0] : null)
  const [addons, setAddons] = useState([])
  const [note,   setNote  ] = useState('')
  const [qty,    setQty   ] = useState(1)

  const itemAddons = ADDON_GROUPS[item.addons] || []
  const basePrice = item.sizes && size ? item.sizes[size] : item.price
  const addonTotal = addons.reduce((s, a) => s + a.price, 0)
  const total = (basePrice + addonTotal) * qty
  const catIcon = MENU.find(c => c.items.some(i => i.id === item.id))?.icon || '☕'

  function toggleAddon(addon) {
    setAddons(prev => prev.find(a => a.id === addon.id)
      ? prev.filter(a => a.id !== addon.id)
      : [...prev, addon])
  }

  function handleAdd() {
    onAdd({ id:`${item.id}-${Date.now()}`, itemId:item.id, name:item.name, size, flavor, addons, note, qty, price:basePrice+addonTotal, total:(basePrice+addonTotal)*qty })
    onClose()
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e=>e.stopPropagation()}>
        <div className="modal-handle"/>

        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:18 }}>
          <div style={{ display:'flex', gap:12, alignItems:'center' }}>
            <div style={{ width:50, height:50, background:'var(--light)', borderRadius:14, display:'flex', alignItems:'center', justifyContent:'center', fontSize:26, flexShrink:0 }}>{catIcon}</div>
            <div>
              <div style={{ fontFamily:'var(--font-display)', fontSize:18 }}>{item.name}</div>
              <div style={{ fontSize:14, color:'var(--green)', fontWeight:600, marginTop:2 }}>${basePrice.toFixed(2)}</div>
            </div>
          </div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={onToggleFav} style={{ background:'var(--light)', border:'none', borderRadius:'50%', width:36, height:36, cursor:'pointer', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center' }}>{isFav?'❤️':'🤍'}</button>
            <button onClick={onClose} style={{ background:'var(--light)', border:'none', borderRadius:'50%', width:36, height:36, cursor:'pointer', fontSize:15, display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
          </div>
        </div>

        {item.sizes && Object.keys(item.sizes).length > 1 && (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Size</div>
            <div style={{ display:'flex', gap:8 }}>
              {Object.entries(item.sizes).map(([s,p])=>(
                <button key={s} onClick={()=>setSize(s)} style={{ flex:1, padding:'11px 0', borderRadius:12, fontSize:13, fontWeight:500, border:size===s?'2px solid var(--green)':'1.5px solid rgba(0,0,0,0.1)', background:size===s?'var(--light)':'#fff', color:size===s?'var(--green)':'#555', cursor:'pointer' }}>
                  {s==='R'?'Regular':'Large'}<br/><span style={{ fontSize:11, fontWeight:400 }}>${p.toFixed(2)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {item.flavors && (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Flavor</div>
            <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
              {item.flavors.map(f=>(
                <button key={f} onClick={()=>setFlavor(f)} style={{ padding:'7px 14px', borderRadius:20, fontSize:12, fontWeight:500, border:flavor===f?'2px solid var(--green)':'1.5px solid rgba(0,0,0,0.1)', background:flavor===f?'var(--light)':'#fff', color:flavor===f?'var(--green)':'#555', cursor:'pointer' }}>{f}</button>
              ))}
            </div>
          </div>
        )}

        {itemAddons.length > 0 && (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Add-ons</div>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {itemAddons.map(a=>{
                const sel = addons.find(x=>x.id===a.id)
                return (
                  <button key={a.id} onClick={()=>toggleAddon(a)} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'11px 14px', borderRadius:12, border:sel?'1.5px solid var(--green)':'0.5px solid rgba(0,0,0,0.1)', background:sel?'var(--light)':'#fff', cursor:'pointer' }}>
                    <span style={{ fontSize:13, color:sel?'var(--green)':'var(--dark)', fontWeight:sel?500:400 }}>{a.name}</span>
                    <span style={{ fontSize:12, color:'#888' }}>+${a.price.toFixed(2)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div style={{ marginBottom:18 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Special instructions</div>
          <textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="e.g. extra hot, less ice, oat milk..." rows={2}
            style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.12)', fontSize:13, resize:'none', outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fafafa' }}/>
        </div>

        <div style={{ display:'flex', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:14, background:'var(--light)', borderRadius:14, padding:'10px 18px', flexShrink:0 }}>
            <button onClick={()=>setQty(q=>Math.max(1,q-1))} style={{ background:'none', border:'none', fontSize:22, cursor:'pointer', color:'var(--green)', fontWeight:700, lineHeight:1, padding:0 }}>−</button>
            <span style={{ fontSize:17, fontWeight:700, minWidth:20, textAlign:'center' }}>{qty}</span>
            <button onClick={()=>setQty(q=>q+1)} style={{ background:'none', border:'none', fontSize:22, cursor:'pointer', color:'var(--green)', fontWeight:700, lineHeight:1, padding:0 }}>+</button>
          </div>
          <button onClick={handleAdd} className="btn-primary" style={{ flex:1, fontSize:15, padding:14 }}>Add · ${total.toFixed(2)}</button>
        </div>
      </div>
    </div>
    , document.body)
}

// ── Checkout sheet ────────────────────────────────────────────
function CheckoutSheet({ cart, onClose, onPlaceOrder, profile }) {
  const [pickupType,  setPickupType ] = useState('asap')
  const [pickupTime,  setPickupTime ] = useState('')
  const [payMethod,   setPayMethod  ] = useState('pay_at_store')
  const [loading,     setLoading    ] = useState(false)
  const [cardDetails, setCardDetails] = useState({ number:'', expiry:'', cvv:'', name:'' })

  const subtotal    = cart.reduce((s,i)=>s+i.total,0)
  const tier        = profile?.tier || 'free'
  const freeASAP    = tier === 'gold'
  const priorityFee = pickupType==='asap' && !freeASAP ? PRIORITY_FEE : 0
  const tax         = (subtotal+priorityFee)*TAX_RATE
  const total       = subtotal+priorityFee+tax

  const walletBalance = parseFloat(localStorage.getItem(`haifa_wallet_${profile?.id}`) || '0')
  const walletSufficient = walletBalance >= total

  const scheduledTimes = ['10:00 AM','10:30 AM','11:00 AM','11:30 AM','12:00 PM','12:30 PM','1:00 PM','1:30 PM','2:00 PM','2:30 PM','3:00 PM','3:30 PM','4:00 PM','4:30 PM','5:00 PM']

  async function handleOrder() {
    if (pickupType==='scheduled'&&!pickupTime) { alert('Please select a pickup time'); return }
    if (payMethod==='card') {
      if (!cardDetails.number||!cardDetails.expiry||!cardDetails.cvv||!cardDetails.name) {
        alert('Please fill in all card details'); return
      }
    }
    if (payMethod==='haifa_wallet' && !walletSufficient) {
      alert('Insufficient Haifa Wallet balance'); return
    }
    setLoading(true)
    await onPlaceOrder({ pickupType, pickupTime:pickupType==='asap'?'ASAP':pickupTime, payMethod, subtotal, priorityFee, tax, total })
    if (payMethod==='haifa_wallet') {
      const newBal = Math.max(0, walletBalance - total)
      localStorage.setItem(`haifa_wallet_${profile?.id}`, newBal.toFixed(2))
    }
    setLoading(false)
  }

  const PAY_METHODS = [
    { id:'pay_at_store',   label:'Pay at Store',      icon:'🏪' },
    { id:'apple_pay',      label:'Apple Pay',          icon:'🍎' },
    { id:'google_pay',     label:'Google Pay',         icon:'🔵' },
    { id:'card',           label:'Credit/Debit Card',  icon:'💳' },
    { id:'haifa_wallet',   label:`Haifa Wallet${walletBalance>0?` · $${walletBalance.toFixed(2)}`:''}`, icon:'👜' },
  ]

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:500, display:'flex', flexDirection:'column', justifyContent:'flex-end' }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:'#f7f4ed', borderRadius:'22px 22px 0 0', padding:'20px 20px 36px', maxHeight:'88vh', overflowY:'auto' }}>
        <div style={{ width:36, height:4, background:'rgba(0,0,0,0.12)', borderRadius:2, margin:'0 auto 16px' }}/>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:22 }}>Checkout</div>
          <button onClick={onClose} style={{ background:'var(--light)', border:'none', borderRadius:'50%', width:32, height:32, cursor:'pointer', fontSize:15 }}>✕</button>
        </div>

        {/* Items summary */}
        <div style={{ marginBottom:16 }}>
          {cart.map(item=>(
            <div key={item.id} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'0.5px solid rgba(0,0,0,0.06)', fontSize:13 }}>
              <div>
                <span style={{ fontWeight:500 }}>{item.qty>1?`${item.qty}× `:''}{item.name}</span>
                {(item.flavor||item.size||(item.addons?.length>0)) && (
                  <div style={{ fontSize:11, color:'#aaa', marginTop:2 }}>
                    {[item.size==='R'?'Regular':item.size==='L'?'Large':null,item.flavor,...(item.addons?.map(a=>a.name)||[])].filter(Boolean).join(' · ')}
                  </div>
                )}
                {item.note && <div style={{ fontSize:11, color:'#bbb', marginTop:1 }}>"{item.note}"</div>}
              </div>
              <span style={{ fontWeight:600 }}>${item.total.toFixed(2)}</span>
            </div>
          ))}
        </div>

        {/* Pickup type */}
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Pickup</div>
          <div style={{ display:'flex', gap:8, marginBottom:10 }}>
            {[['asap','⚡ ASAP'],['scheduled','🕐 Scheduled']].map(([t,l])=>(
              <button key={t} onClick={()=>setPickupType(t)} style={{ flex:1, padding:'11px', borderRadius:12, fontSize:13, fontWeight:500, border:pickupType===t?'2px solid var(--green)':'1.5px solid rgba(0,0,0,0.1)', background:pickupType===t?'var(--light)':'#fff', color:pickupType===t?'var(--green)':'#555', cursor:'pointer' }}>{l}</button>
            ))}
          </div>
          {pickupType==='asap' && !freeASAP && (
            <div style={{ background:'#fff8e0', borderRadius:10, padding:'10px 14px', fontSize:12, color:'#b8860b', fontWeight:500 }}>
              ⚡ Priority fee +${PRIORITY_FEE.toFixed(2)} — your order goes to the front of the queue
            </div>
          )}
          {pickupType==='asap' && freeASAP && (
            <div style={{ background:'var(--light)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'var(--green)', fontWeight:500 }}>
              ★ Gold perk — ASAP priority fee waived!
            </div>
          )}
          {pickupType==='scheduled' && tier==='regular' && (
            <div style={{ background:'var(--light)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'var(--green)', fontWeight:500 }}>
              ⭐ Regular perk — scheduled orders get priority prep!
            </div>
          )}
          {pickupType==='scheduled' && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginTop:8 }}>
              {scheduledTimes.map(t=>(
                <button key={t} onClick={()=>setPickupTime(t)} style={{ padding:'7px 14px', borderRadius:20, fontSize:12, fontWeight:500, border:pickupTime===t?'2px solid var(--green)':'1.5px solid rgba(0,0,0,0.1)', background:pickupTime===t?'var(--light)':'#fff', color:pickupTime===t?'var(--green)':'#555', cursor:'pointer' }}>{t}</button>
              ))}
            </div>
          )}
        </div>

        {/* Payment method */}
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Payment</div>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {PAY_METHODS.map(pm=>(
              <button key={pm.id} onClick={()=>setPayMethod(pm.id)} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', borderRadius:12, border:payMethod===pm.id?'2px solid var(--green)':'0.5px solid rgba(0,0,0,0.1)', background:payMethod===pm.id?'var(--light)':'#fff', cursor:'pointer', textAlign:'left' }}>
                <span style={{ fontSize:20 }}>{pm.icon}</span>
                <span style={{ fontSize:14, fontWeight:500, color:payMethod===pm.id?'var(--green)':'var(--dark)' }}>{pm.label}</span>
                {payMethod===pm.id && <span style={{ marginLeft:'auto', color:'var(--green)', fontWeight:700 }}>✓</span>}
              </button>
            ))}
          </div>

          {/* Card form */}
          {payMethod==='card' && (
            <div style={{ marginTop:12, display:'flex', flexDirection:'column', gap:8 }}>
              <input placeholder="Cardholder name" value={cardDetails.name}
                onChange={e=>setCardDetails(c=>({...c,name:e.target.value}))}
                style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fff' }}/>
              <input placeholder="Card number" value={cardDetails.number}
                onChange={e=>setCardDetails(c=>({...c,number:e.target.value.replace(/\D/g,'').slice(0,16)}))}
                style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fff', letterSpacing:2 }}/>
              <div style={{ display:'flex', gap:8 }}>
                <input placeholder="MM/YY" value={cardDetails.expiry}
                  onChange={e=>setCardDetails(c=>({...c,expiry:e.target.value}))}
                  style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fff' }}/>
                <input placeholder="CVV" value={cardDetails.cvv}
                  onChange={e=>setCardDetails(c=>({...c,cvv:e.target.value.replace(/\D/g,'').slice(0,4)}))}
                  style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.15)', fontSize:13, outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fff' }}/>
              </div>
              <div style={{ fontSize:11, color:'#888', marginTop:2 }}>🔒 Your card details are encrypted and secure</div>
            </div>
          )}

          {/* Wallet warning */}
          {payMethod==='haifa_wallet' && !walletSufficient && (
            <div style={{ marginTop:10, background:'#fde8e8', borderRadius:10, padding:'10px 14px', fontSize:12, color:'var(--danger)', fontWeight:500 }}>
              Insufficient balance (${walletBalance.toFixed(2)}). Top up in your Account.
            </div>
          )}
          {payMethod==='haifa_wallet' && walletSufficient && (
            <div style={{ marginTop:10, background:'var(--light)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'var(--green)', fontWeight:500 }}>
              👜 ${walletBalance.toFixed(2)} available · ${(walletBalance-total).toFixed(2)} remaining after payment
            </div>
          )}
        </div>

        {/* Price breakdown */}
        <div style={{ background:'var(--light)', borderRadius:14, padding:'14px 16px', marginBottom:16 }}>
          {[['Subtotal', subtotal], priorityFee>0?['Priority fee (ASAP)', priorityFee]:null, ['GST (5%)', tax]].filter(Boolean).map(([l,v])=>(
            <div key={l} style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#666', marginBottom:6 }}>
              <span>{l}</span><span>${v.toFixed(2)}</span>
            </div>
          ))}
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:17, fontWeight:700, color:'var(--dark)', paddingTop:8, borderTop:'0.5px solid rgba(0,0,0,0.1)', marginTop:4 }}>
            <span>Total</span><span>${total.toFixed(2)}</span>
          </div>
        </div>

        <div style={{ fontSize:11, color:'#aaa', marginBottom:12, textAlign:'center' }}>
          Pickup orders only · No delivery · 2-hour pickup window
        </div>

        <button onClick={handleOrder} disabled={loading||cart.length===0} className="btn-primary" style={{ fontSize:16, padding:16 }}>
          {loading?'Placing order…':`Place Order · $${total.toFixed(2)}`}
        </button>
      </div>
    </div>
  )
}

// ── Order confirmed ───────────────────────────────────────────
function OrderConfirmed({ order, onClose }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
      <div style={{ background:'#fff', borderRadius:24, padding:32, width:'100%', maxWidth:360, textAlign:'center' }}>
        <div style={{ fontSize:56, marginBottom:12 }}>✅</div>
        <div style={{ fontFamily:'var(--font-display)', fontSize:26, marginBottom:6 }}>Order Placed!</div>
        <div style={{ fontSize:13, color:'#888', marginBottom:20 }}>Show this at the counter</div>
        <div style={{ background:'var(--dark)', borderRadius:18, padding:'20px', marginBottom:14 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,0.4)', textTransform:'uppercase', letterSpacing:2, marginBottom:6 }}>Order Number</div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:48, color:'var(--gold)', fontWeight:700, letterSpacing:6 }}>#{order.order_number}</div>
        </div>
        <div style={{ background:'var(--light)', borderRadius:12, padding:'12px', marginBottom:20, fontSize:13, color:'var(--green)', fontWeight:500 }}>
          🕐 {order.pickup_type==='asap'?'Ready in ~10 minutes':order.pickup_time}
        </div>
        <button onClick={onClose} className="btn-primary">Done</button>
      </div>
    </div>
  )
}

// ── Refund request modal ──────────────────────────────────────
function RefundModal({ order, onClose, onSubmit }) {
  const REASONS = ['Wrong item received','Missing items','Poor quality','Duplicate payment','Store unable to fulfill','Other']
  const [reason,   setReason  ] = useState('')
  const [comments, setComments] = useState('')
  const [loading,  setLoading ] = useState(false)

  async function handleSubmit() {
    if (!reason) { alert('Please select a reason'); return }
    setLoading(true)
    await onSubmit({ reason, comments })
    setLoading(false)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e=>e.stopPropagation()} style={{ maxHeight:'80dvh' }}>
        <div style={{ fontFamily:'var(--font-display)', fontSize:20, marginBottom:14 }}>Request Refund</div>
        <div style={{ fontSize:12, color:'#888', marginBottom:14 }}>Order #{order.order_number}</div>
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Reason</div>
          {REASONS.map(r=>(
            <button key={r} onClick={()=>setReason(r)} style={{ display:'block', width:'100%', textAlign:'left', padding:'10px 14px', marginBottom:6, borderRadius:10, border:reason===r?'1.5px solid var(--green)':'0.5px solid rgba(0,0,0,0.1)', background:reason===r?'var(--light)':'#fff', fontSize:13, cursor:'pointer', color:reason===r?'var(--green)':'var(--dark)' }}>{r}</button>
          ))}
        </div>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Comments (optional)</div>
          <textarea value={comments} onChange={e=>setComments(e.target.value)} placeholder="Tell us what happened..." rows={3}
            style={{ width:'100%', padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.12)', fontSize:13, resize:'none', outline:'none', boxSizing:'border-box', fontFamily:'inherit', background:'#fafafa' }}/>
        </div>
        <button onClick={handleSubmit} disabled={loading||!reason} className="btn-primary">{loading?'Submitting…':'Submit Refund Request'}</button>
      </div>
    </div>
  )
}

// ── Support modal ─────────────────────────────────────────────
function SupportModal({ onClose, profile }) {
  const [messages, setMessages] = useState([
    { id:1, is_staff:true, message:"Hi! How can we help you today?", created_at:new Date().toISOString() }
  ])
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)

  function sendMessage() {
    if (!input.trim()) return
    setMessages(prev=>[...prev, { id:Date.now(), is_staff:false, message:input.trim(), created_at:new Date().toISOString() }])
    setInput('')
    // Simulate staff reply
    setTimeout(()=>{
      setMessages(prev=>[...prev, { id:Date.now()+1, is_staff:true, message:"Thanks for reaching out! A team member will be with you shortly. For urgent orders please call us directly.", created_at:new Date().toISOString() }])
    }, 1500)
  }

  useEffect(()=>{ bottomRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages])

  return (
    <div style={{ position:'fixed', inset:0, background:'#fff', zIndex:300, display:'flex', flexDirection:'column' }}>
      <div style={{ background:'var(--dark)', padding:'20px', color:'#fff', display:'flex', alignItems:'center', gap:12 }}>
        <button onClick={onClose} style={{ background:'rgba(255,255,255,0.1)', border:'none', borderRadius:8, padding:'8px 14px', color:'#fff', fontSize:13, cursor:'pointer' }}>← Back</button>
        <div>
          <div style={{ fontWeight:500 }}>Haifa Support</div>
          <div style={{ fontSize:11, color:'rgba(255,255,255,0.5)' }}>● Online</div>
        </div>
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:16, display:'flex', flexDirection:'column', gap:10 }}>
        {messages.map(m=>(
          <div key={m.id} style={{ display:'flex', justifyContent:m.is_staff?'flex-start':'flex-end' }}>
            <div style={{ maxWidth:'75%', padding:'10px 14px', borderRadius:m.is_staff?'4px 14px 14px 14px':'14px 4px 14px 14px', background:m.is_staff?'var(--light)':'var(--dark)', color:m.is_staff?'var(--dark)':'#fff', fontSize:13 }}>
              {m.message}
              <div style={{ fontSize:10, color:m.is_staff?'#aaa':'rgba(255,255,255,0.5)', marginTop:4, textAlign:'right' }}>{timeAgo(m.created_at)}</div>
            </div>
          </div>
        ))}
        <div ref={bottomRef}/>
      </div>

      <div style={{ padding:'12px 16px', borderTop:'0.5px solid rgba(0,0,0,0.08)', display:'flex', gap:8 }}>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendMessage()}
          placeholder="Type a message..." style={{ flex:1, padding:'11px 14px', borderRadius:12, border:'0.5px solid rgba(0,0,0,0.12)', fontSize:13, outline:'none' }}/>
        <button onClick={sendMessage} style={{ background:'var(--green)', border:'none', borderRadius:12, padding:'11px 16px', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:14 }}>Send</button>
      </div>

      <div style={{ padding:'10px 16px 20px', textAlign:'center', fontSize:11, color:'#aaa' }}>
        📞 Call store: (403) 000-0000 · Mon–Fri 8am–6pm
      </div>
    </div>
  )
}

// ── Notifications panel ───────────────────────────────────────
function NotificationsPanel({ notifications, onClose, onMarkRead }) {
  const typeIcon = { order:'📋', points:'⭐', refund:'💰', support:'💬', promo:'🏷️', info:'ℹ️' }
  return (
    <div style={{ position:'fixed', inset:0, background:'#fff', zIndex:300, display:'flex', flexDirection:'column' }}>
      <div style={{ background:'var(--dark)', padding:'20px', color:'#fff', display:'flex', alignItems:'center', gap:12 }}>
        <button onClick={onClose} style={{ background:'rgba(255,255,255,0.1)', border:'none', borderRadius:8, padding:'8px 14px', color:'#fff', fontSize:13, cursor:'pointer' }}>← Back</button>
        <div style={{ fontFamily:'var(--font-display)', fontSize:18 }}>Notifications</div>
      </div>
      <div style={{ flex:1, overflowY:'auto', padding:16 }}>
        {notifications.length===0 && <div style={{ textAlign:'center', padding:40, color:'#aaa' }}>No notifications yet</div>}
        {notifications.map(n=>(
          <button key={n.id} onClick={()=>onMarkRead(n.id)} style={{ display:'flex', gap:12, padding:'14px', background:n.read_at?'#fff':'var(--light)', borderRadius:14, marginBottom:8, width:'100%', textAlign:'left', border:n.read_at?'0.5px solid rgba(0,0,0,0.06)':'0.5px solid rgba(45,90,45,0.2)', cursor:'pointer' }}>
            <div style={{ fontSize:22, flexShrink:0 }}>{typeIcon[n.type]||'ℹ️'}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:n.read_at?400:600, color:'var(--dark)' }}>{n.title}</div>
              <div style={{ fontSize:12, color:'#888', marginTop:2 }}>{n.body}</div>
              <div style={{ fontSize:11, color:'#bbb', marginTop:4 }}>{timeAgo(n.created_at)}</div>
            </div>
            {!n.read_at && <div style={{ width:8, height:8, borderRadius:'50%', background:'var(--green)', flexShrink:0, marginTop:4 }}/>}
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Main OrderPage ────────────────────────────────────────────
export default function OrderPage() {
  const { user, profile, refreshProfile } = useAuth()
  const { showToast } = useToast()
  const [showUpgrade, setShowUpgrade] = useState(true)
  const [showInfo,    setShowInfo   ] = useState(true)
  const [refreshing,  setRefreshing ] = useState(false)
  const hour = new Date().getHours()
  const greeting = hour<12 ? 'Good morning' : hour<17 ? 'Good afternoon' : 'Good evening'
  const firstName = profile?.name ? profile.name.split(' ')[0] : ''
  const points = profile?.points ?? 0
  const tier   = profile?.tier   ?? 'free'
  const TIER_LABEL2 = { free:'Member', regular:'⭐ Regular', gold:'★ Gold' }
  const TIER_RATE2 = { free:15, regular:18, gold:22 }
  async function handleRefresh() { setRefreshing(true); await refreshProfile(); setTimeout(()=>setRefreshing(false),600) }
  const { notifications, unreadCount, markRead, markAllRead, sendNotification } = useNotifications()

  const [activeCategory, setActiveCategory] = useState('Hot Drinks')
  const [cart,           setCart          ] = useState([])
  const [customizing,    setCustomizing   ] = useState(null)
  const [showCheckout,   setShowCheckout  ] = useState(false)
  const [confirmed,      setConfirmed     ] = useState(null)
  const [favorites,      setFavorites     ] = useState([])
  const [activeOrders,   setActiveOrders  ] = useState([])
  const [pastOrders,     setPastOrders    ] = useState([])
  const [view,           setView          ] = useState('menu') // menu | orders | notifications | support
  const [refundOrder,    setRefundOrder   ] = useState(null)
  const [showSupport,    setShowSupport   ] = useState(false)
  const [inAppNotif,     setInAppNotif    ] = useState(null)
  const channelRef = useRef(null)

  useEffect(() => {
    if (!user?.id) return
    const saved = localStorage.getItem(`haifa_favs_${user.id}`)
    if (saved) setFavorites(JSON.parse(saved))
    fetchOrders()
    subscribeToOrders()

    // Listen for in-app notification events
    const handler = e => {
      setInAppNotif(e.detail)
      setTimeout(() => setInAppNotif(null), 4000)
    }
    window.addEventListener('haifa-notification', handler)
    return () => {
      window.removeEventListener('haifa-notification', handler)
      if (channelRef.current) supabase.removeChannel(channelRef.current)
    }
  }, [user?.id])

  async function fetchOrders() {
    try {
      const { data } = await supabase.from('orders').select('*')
        .eq('user_id', user.id).order('created_at', { ascending:false }).limit(20)
      const active = (data||[]).filter(o=>['received','preparing','ready'].includes(o.status))
      const past   = (data||[]).filter(o=>['completed','cancelled','expired'].includes(o.status))
      setActiveOrders(active)
      setPastOrders(past)
    } catch {}
  }

  function subscribeToOrders() {
    if (typeof supabase.channel !== 'function') return
    channelRef.current = supabase.channel(`orders-${user.id}`)
      .on('postgres_changes', { event:'UPDATE', schema:'public', table:'orders', filter:`user_id=eq.${user.id}` },
        payload => {
          const updated = payload.new
          setActiveOrders(prev => {
            const exists = prev.find(o=>o.id===updated.id)
            if (['completed','cancelled','expired'].includes(updated.status)) {
              setPastOrders(pp=>[updated,...pp])
              return prev.filter(o=>o.id!==updated.id)
            }
            return exists ? prev.map(o=>o.id===updated.id?updated:o) : [updated,...prev]
          })
          // Show in-app notification for status change
          const msgs = { preparing:'Your order is being prepared! ☕', ready:'Your order is ready for pickup! 🎉', completed:'Order completed. Thanks! ⭐', cancelled:'Your order was cancelled.' }
          if (msgs[updated.status]) {
            setInAppNotif({ title: msgs[updated.status], type:'order' })
            setTimeout(()=>setInAppNotif(null), 4000)
          }
        })
      .subscribe()
  }

  function toggleFav(itemId) {
    const newFavs = favorites.includes(itemId) ? favorites.filter(f=>f!==itemId) : [...favorites, itemId]
    setFavorites(newFavs)
    localStorage.setItem(`haifa_favs_${user.id}`, JSON.stringify(newFavs))
    showToast(favorites.includes(itemId)?'Removed from favourites':'❤️ Added to favourites!')
  }

  function addToCart(item) { setCart(prev=>[...prev,item]); showToast(`${item.name} added!`) }
  function removeFromCart(id) { setCart(prev=>prev.filter(i=>i.id!==id)) }

  async function placeOrder({ pickupType, pickupTime, payMethod, subtotal, priorityFee, tax, total }) {
    const orderNum = Math.floor(1000 + Math.random() * 9000)
    const pts = Math.round(total * (TIER_RATE[profile?.tier||'free']))
    try {
      const { data:order } = await supabase.from('orders').insert({
        user_id: user.id, order_number: orderNum,
        items: cart, pickup_type: pickupType, pickup_time: pickupTime,
        payment_method: payMethod, subtotal, priority_fee: priorityFee, tax, total,
        status: 'received', points_awarded: pts
      }).select().single()

      // Award points immediately
      await supabase.from('profiles').update({ points:(profile?.points||0)+pts }).eq('id', user.id)
      await supabase.from('transactions').insert({ user_id:user.id, type:'earn', points:pts, note:`Order #${orderNum}` })

      // Send notification to customer
      await sendNotification(user.id, 'Order Received! 📋', `Your order #${orderNum} has been received. We'll start preparing it shortly.`, 'order')

      setCart([])
      setShowCheckout(false)
      setConfirmed({ order_number: orderNum, pickup_type: pickupType, pickup_time: pickupTime })
      fetchOrders()
      showToast(`+${pts} points added!`)
    } catch(e) {
      showToast('Failed to place order. Please try again.')
    }
  }

  async function submitRefund({ reason, comments }) {
    if (!refundOrder) return
    try {
      const policy = getCancellationFee(refundOrder)
      await supabase.from('refund_requests').insert({
        order_id: refundOrder.id, user_id: user.id, reason, comments
      })
      // Cancel the order when a refund is requested
      if (['received','preparing','ready'].includes(refundOrder.status)) {
        await supabase.from('orders').update({ status:'cancelled' }).eq('id', refundOrder.id)
        if ((refundOrder.points_awarded ?? 0) > 0) {
          await supabase.from('profiles').update({ points: Math.max(0,(profile?.points||0)-refundOrder.points_awarded) }).eq('id', user.id)
          await supabase.from('transactions').insert({ user_id:user.id, type:'redeem', points:-refundOrder.points_awarded, note:`Refund #${refundOrder.order_number}` })
        }
      }
      await sendNotification(user.id, 'Refund Request Received', `Your refund request for order #${refundOrder.order_number} has been submitted and your order has been cancelled.${policy.refund>0?` Refund of $${policy.refund.toFixed(2)} will be processed.`:''}`, 'refund')
      showToast('Refund submitted — order cancelled')
      fetchOrders()
      refreshProfile()
    } catch { showToast('Failed to submit. Try again.') }
  }

  async function cancelOrder(order) {
    if (!['received','preparing'].includes(order.status)) {
      showToast('Order cannot be cancelled at this stage')
      return
    }
    const policy = getCancellationFee(order)
    const confirmed = window.confirm(
      `Cancel order #${order.order_number}?

${policy.label}

Proceed?`
    )
    if (!confirmed) return
    try {
      await supabase.from('orders').update({ status:'cancelled' }).eq('id', order.id)
      // Remove points
      if (order.points_awarded > 0) {
        await supabase.from('profiles').update({ points:Math.max(0,(profile?.points||0)-order.points_awarded) }).eq('id', user.id)
        await supabase.from('transactions').insert({ user_id:user.id, type:'redeem', points:-order.points_awarded, note:`Order #${order.order_number} cancelled` })
      }
      await sendNotification(user.id, 'Order Cancelled', `Order #${order.order_number} cancelled. ${policy.refund > 0 ? `Refund of $${policy.refund.toFixed(2)} will be processed.` : 'No refund applicable.'}`, 'order')
      showToast(`Order cancelled — ${policy.label}`)
      fetchOrders()
    } catch { showToast('Failed to cancel') }
  }

  const favItems = ALL_ITEMS.filter(i=>favorites.includes(i.id))
  const currentItems = MENU.find(c=>c.category===activeCategory)?.items||[]
  const cartCount = cart.reduce((s,i)=>s+i.qty,0)
  const cartTotal = cart.reduce((s,i)=>s+i.total,0)

  if (showSupport) return <SupportModal onClose={()=>setShowSupport(false)} profile={profile}/>
  if (view==='notifications') return <NotificationsPanel notifications={notifications} onClose={()=>setView('menu')} onMarkRead={markRead}/>

  return (
    <div className={`screen fade-up${cartCount>0?' has-cart':''}`}>

      {/* In-app notification toast */}
      {inAppNotif && (
        <div style={{ position:'fixed', top:20, left:16, right:16, zIndex:400, background:'var(--dark)', color:'#fff', borderRadius:14, padding:'14px 16px', fontSize:13, fontWeight:500, boxShadow:'0 8px 24px rgba(0,0,0,0.3)', display:'flex', gap:10, alignItems:'center' }}>
          <span style={{ fontSize:20 }}>🔔</span>
          <span style={{ flex:1 }}>{inAppNotif.title || inAppNotif.body}</span>
          <button onClick={()=>setInAppNotif(null)} style={{ background:'none', border:'none', color:'rgba(255,255,255,0.5)', cursor:'pointer', fontSize:16 }}>✕</button>
        </div>
      )}

      {/* Header — same as Points page */}
      <div style={{ background:'var(--dark)', padding:'20px 20px 28px', color:'#fff' }}>
        <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:2 }}>{greeting},</div>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:26, fontWeight:500 }}>{firstName} ✨</div>
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <button onClick={()=>setView('notifications')} style={{ position:'relative', background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:36, height:36, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'#fff' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              {unreadCount>0 && <div style={{ position:'absolute', top:-2, right:-2, background:'var(--danger)', borderRadius:'50%', width:16, height:16, fontSize:9, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff' }}>{unreadCount}</div>}
            </button>
            <button onClick={async()=>{ setRefreshing(true); await refreshProfile(); setTimeout(()=>setRefreshing(false),600) }} style={{ background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:36, height:36, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'#fff', fontSize:16, transform:refreshing?'rotate(360deg)':'none', transition:'transform 0.5s' }}>↻</button>
          </div>
        </div>
      </div>

      {/* Points card */}
      <div style={{ margin:'-16px 16px 0', background:'var(--green)', borderRadius:'var(--radius)', padding:'18px 20px', color:'#fff', position:'relative', overflow:'hidden', border:'0.5px solid rgba(255,255,255,0.1)' }}>
        <div style={{ position:'absolute', right:-20, top:-20, width:100, height:100, borderRadius:'50%', background:'rgba(255,255,255,0.04)' }}/>
        <div style={{ fontSize:11, color:'rgba(255,255,255,0.6)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:4 }}>Your points</div>
        <div style={{ fontFamily:'var(--font-display)', fontSize:52, fontWeight:500, lineHeight:1 }}>{points.toLocaleString()}</div>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginTop:10 }}>
          <span style={{ background:'var(--gold)', color:'var(--dark)', fontSize:10, fontWeight:500, padding:'3px 10px', borderRadius:20 }}>{TIER_LABEL2[tier]}</span>
          <span style={{ fontSize:11, color:'rgba(255,255,255,0.6)' }}>{TIER_RATE2[tier]} pts per $1</span>
        </div>
        <div style={{ marginTop:14 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'rgba(255,255,255,0.6)', marginBottom:6 }}>
            <span>{points} pts</span>
            <span>{activeOrders.length>0?`${activeOrders.length} active order${activeOrders.length>1?'s':''}`:''}</span>
          </div>
          <div style={{ background:'rgba(255,255,255,0.2)', borderRadius:4, height:5 }}>
            <div style={{ background:'var(--gold)', height:5, borderRadius:4, width:`${Math.min((points/520)*100,100)}%`, transition:'width 0.4s ease' }}/>
          </div>
        </div>
      </div>

      {/* Upgrade banner */}
      {tier==='free' && showUpgrade && (
        <div style={{ margin:'16px 16px 0', background:'var(--gold-light)', borderRadius:'var(--radius)', padding:'12px 14px', display:'flex', alignItems:'center', gap:10, position:'relative' }}>
          <span style={{ fontSize:18 }}>⭐</span>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:12, fontWeight:500, color:'#7a5c10' }}>Upgrade for more points per $1</div>
            <div style={{ fontSize:11, color:'#a07820', marginTop:1 }}>Regular: 18pts/$1 · Gold: 22pts/$1 + free ASAP fee</div>
          </div>
          <button onClick={()=>setShowUpgrade(false)} style={{ position:'absolute', top:8, right:10, background:'none', border:'none', cursor:'pointer', fontSize:14, color:'#a07820' }}>✕</button>
        </div>
      )}

      {/* Orders/Menu toggle */}
      <div style={{ margin:'12px 16px 0', display:'flex', gap:8 }}>
        <button onClick={()=>setView('menu')} style={{ flex:1, padding:'10px', borderRadius:12, fontSize:13, fontWeight:500, background:view==='menu'?'var(--dark)':'var(--light)', color:view==='menu'?'#fff':'var(--dark)', border:'none', cursor:'pointer', transition:'all 0.2s' }}>🍽️ Menu</button>
        <button onClick={()=>setView('orders')} style={{ flex:1, padding:'10px', borderRadius:12, fontSize:13, fontWeight:500, background:view==='orders'?'var(--dark)':'var(--light)', color:view==='orders'?'#fff':'var(--dark)', border:'none', cursor:'pointer', transition:'all 0.2s', position:'relative', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
          📋 Orders
          {activeOrders.length>0 && <span style={{ background:'var(--green)', borderRadius:20, padding:'1px 7px', fontSize:11, fontWeight:700, color:'#fff' }}>{activeOrders.length}</span>}
        </button>
      </div>

      {view==='orders' ? (
        <div style={{ padding:16 }}>
          {/* Active orders */}
          {activeOrders.length>0 && (
            <>
              <div style={{ fontSize:12, fontWeight:700, color:'var(--green)', textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>Active Orders</div>
              {activeOrders.map(o=>(
                <div key={o.id}>
                  <OrderTracker order={o}/>
                  <div style={{ display:'flex', gap:8, marginBottom:14 }}>
                    {o.status==='received' && (
                      <button onClick={()=>cancelOrder(o)} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid var(--danger)', background:'#fff', color:'var(--danger)', fontSize:13, cursor:'pointer', fontWeight:500 }}>Cancel Order</button>
                    )}
                    <button onClick={()=>{setRefundOrder(o)}} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid #ddd', background:'#fff', color:'#666', fontSize:13, cursor:'pointer' }}>Request Refund</button>
                    <button onClick={()=>setShowSupport(true)} style={{ flex:1, padding:'10px', borderRadius:10, border:'1px solid #ddd', background:'#fff', color:'#666', fontSize:13, cursor:'pointer' }}>💬 Support</button>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Past orders */}
          {pastOrders.length>0 && (
            <>
              <div style={{ fontSize:12, fontWeight:700, color:'#888', textTransform:'uppercase', letterSpacing:0.8, marginBottom:10, marginTop:4 }}>Past Orders</div>
              {pastOrders.map(o=>(
                <div key={o.id} className="card" style={{ marginBottom:10 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                    <div style={{ fontFamily:'var(--font-display)', fontSize:18 }}>#{o.order_number}</div>
                    <div style={{ fontSize:11, padding:'4px 12px', borderRadius:20, fontWeight:600, background:o.status==='completed'?'var(--light)':'#fde8e8', color:o.status==='completed'?'var(--green)':'var(--danger)' }}>
                      {o.status==='completed'?'✓ Completed':'✕ Cancelled'}
                    </div>
                  </div>
                  <div style={{ fontSize:12, color:'#888' }}>{o.items?.map(i=>i.name).join(', ')}</div>
                  <div style={{ display:'flex', justifyContent:'space-between', marginTop:8, fontSize:13 }}>
                    <button onClick={()=>{
                      // Reorder — add all items to cart
                      o.items?.forEach(i=>addToCart(i))
                      setView('menu')
                      showToast('Items added to cart!')
                    }} style={{ fontSize:12, color:'var(--green)', background:'none', border:'none', cursor:'pointer', fontWeight:500 }}>↩ Reorder</button>
                    <span style={{ fontWeight:600 }}>${o.total?.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </>
          )}

          {activeOrders.length===0 && pastOrders.length===0 && (
            <div style={{ textAlign:'center', padding:48, color:'#aaa' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>🧾</div>
              <div style={{ fontSize:15 }}>No orders yet</div>
              <button onClick={()=>setView('menu')} style={{ marginTop:16, background:'var(--green)', color:'#fff', border:'none', borderRadius:12, padding:'12px 24px', fontSize:14, cursor:'pointer', fontWeight:500 }}>Start an order</button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Active order tracker inline */}
          {activeOrders.length>0 && (
            <div style={{ margin:'0 16px', marginTop:12 }}>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--green)', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>Active Order</div>
              <OrderTracker order={activeOrders[0]}/>
            </div>
          )}

          {/* Favourites */}
          {favItems.length>0 && (
            <div style={{ padding:'12px 16px 0' }}>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--green)', textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>❤️ Favourites</div>
              <div style={{ display:'flex', gap:8, overflowX:'auto', paddingBottom:4, scrollbarWidth:'none' }}>
                {favItems.map(item=>(
                  <button key={item.id} onClick={()=>setCustomizing(item)} style={{ flexShrink:0, background:'#fff', border:'1.5px solid var(--green)', borderRadius:12, padding:'8px 14px', fontSize:13, fontWeight:500, color:'var(--green)', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                    {item.name} <span style={{ fontSize:12, color:'#aaa', fontWeight:400 }}>${item.price.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Category tabs */}
          <div style={{ display:'flex', gap:6, padding:'12px 16px', overflowX:'auto', scrollbarWidth:'none', borderBottom:'0.5px solid rgba(0,0,0,0.06)' }}>
            {MENU.map(c=>(
              <button key={c.category} onClick={()=>setActiveCategory(c.category)} style={{ flexShrink:0, padding:'8px 14px', borderRadius:20, fontSize:12, fontWeight:500, background:activeCategory===c.category?'var(--dark)':'var(--light)', color:activeCategory===c.category?'#fff':'var(--dark)', border:'none', cursor:'pointer', transition:'all 0.15s', display:'flex', alignItems:'center', gap:5 }}>
                {c.icon} {c.category}
              </button>
            ))}
          </div>

          {/* Items */}
          <div style={{ padding:'10px 16px', display:'flex', flexDirection:'column', gap:1 }}>
            {currentItems.map((item, idx)=>{
              const cat = MENU.find(c=>c.items.includes(item))
              const catIcon = cat?.icon
              const isFirst = idx === 0
              const isLast  = idx === currentItems.length - 1
              const isFav   = favorites.includes(item.id)
              return (
                <button key={item.id} onClick={()=>setCustomizing(item)} style={{
                  display:'flex', alignItems:'center', gap:12, padding:'13px 14px',
                  background: isFav ? '#fffef8' : '#fff',
                  borderRadius: isFirst && isLast ? 14 : isFirst ? '14px 14px 0 0' : isLast ? '0 0 14px 14px' : 0,
                  border: isFav ? '0.5px solid rgba(201,168,76,0.35)' : '0.5px solid rgba(0,0,0,0.07)',
                  borderTop: !isFirst ? 'none' : undefined,
                  cursor:'pointer', textAlign:'left', width:'100%'
                }}>
                  <div style={{ width:44, height:44, background:'var(--light)', borderRadius:11, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, flexShrink:0 }}>{catIcon}</div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:500, color:'var(--dark)', lineHeight:1.3 }}>{item.name}</div>
                    <div style={{ fontSize:11, color:'#bbb', marginTop:2, lineHeight:1.3 }}>
                      {[
                        item.sizes && Object.keys(item.sizes).length>1 ? 'Regular / Large' : null,
                        item.flavors ? item.flavors.slice(0,2).join(' · ')+(item.flavors.length>2?'…':'') : null
                      ].filter(Boolean).join(' · ') || ' '}
                    </div>
                  </div>
                  <div style={{ textAlign:'right', flexShrink:0, minWidth:52 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:'var(--green)' }}>${item.price.toFixed(2)}</div>
                    {isFav && <div style={{ fontSize:11, marginTop:2 }}>❤️</div>}
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}

      {/* Modals */}
      {customizing && <CustomizeModal item={customizing} isFav={favorites.includes(customizing.id)} onToggleFav={()=>toggleFav(customizing.id)} onAdd={addToCart} onClose={()=>setCustomizing(null)}/>}
      {showCheckout && <CheckoutSheet cart={cart} profile={profile} onClose={()=>setShowCheckout(false)} onPlaceOrder={placeOrder}/>}
      {confirmed && <OrderConfirmed order={confirmed} onClose={()=>setConfirmed(null)}/>}
      {refundOrder && <RefundModal order={refundOrder} onClose={()=>setRefundOrder(null)} onSubmit={submitRefund}/>}

      {cartCount>0 && createPortal(
        <button className="floating-cart" onClick={()=>setShowCheckout(true)}>
          <div style={{ background:'var(--green)', borderRadius:8, padding:'3px 10px', fontSize:13, fontWeight:700 }}>{cartCount}</div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:17 }}>View Order</div>
          <div style={{ fontSize:15, fontWeight:700, color:'var(--gold)' }}>${cartTotal.toFixed(2)}</div>
        </button>,
        document.body
      )}
    </div>
  )
}
