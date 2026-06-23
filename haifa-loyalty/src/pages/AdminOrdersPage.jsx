import { useState, useEffect, useRef } from 'react'
import { useToast } from '../context/ToastContext'
import { useNotifications } from '../context/NotificationContext'
import { supabase } from '../supabase'

const STATUS_FLOW = { received:'preparing', preparing:'ready', ready:'completed' }
const STATUS_LABELS = { received:'Received', preparing:'Preparing', ready:'Ready', completed:'Done', cancelled:'Cancelled' }
const STATUS_COLORS = { received:'#b8860b', preparing:'var(--green)', ready:'#1a7a4a', completed:'#888', cancelled:'var(--danger)' }
const STATUS_BG = { received:'#fff8e0', preparing:'var(--light)', ready:'#e0f7ef', completed:'#f0f0f0', cancelled:'#fde8e8' }

function timeAgo(ts) {
  const d = Date.now() - new Date(ts).getTime()
  if (d < 60000) return 'Just now'
  if (d < 3600000) return `${Math.floor(d/60000)}m ago`
  return `${Math.floor(d/3600000)}h ago`
}

export default function AdminOrdersPage({ onBack }) {
  const { showToast } = useToast()
  const { sendNotification } = useNotifications()
  const [orders,    setOrders   ] = useState([])
  const [view,      setView     ] = useState('queue') // queue | kitchen | refunds
  const [refunds,   setRefunds  ] = useState([])
  const [loading,   setLoading  ] = useState(true)
  const [filter,    setFilter   ] = useState('active') // active | all
  const channelRef = useRef(null)

  useEffect(() => {
    fetchOrders()
    fetchRefunds()
    subscribeToOrders()
    return () => { if (channelRef.current) supabase.removeChannel(channelRef.current) }
  }, [])

  async function fetchOrders() {
    setLoading(true)
    try {
      const { data } = await supabase.from('orders')
        .select('*, profiles(name, phone, email)')
        .order('created_at', { ascending: false })
        .limit(50)
      setOrders(data || [])
    } catch {}
    setLoading(false)
  }

  async function fetchRefunds() {
    try {
      const { data } = await supabase.from('refund_requests')
        .select('*, orders(order_number, total), profiles(name)')
        .eq('status', 'pending').order('created_at', { ascending:false })
      setRefunds(data || [])
    } catch {}
  }

  function subscribeToOrders() {
    if (typeof supabase.channel !== 'function') return
    channelRef.current = supabase.channel('admin-orders')
      .on('postgres_changes', { event:'INSERT', schema:'public', table:'orders' }, payload => {
        setOrders(prev => [{ ...payload.new }, ...prev])
        showToast(`🔔 New order #${payload.new.order_number}!`)
      })
      .on('postgres_changes', { event:'UPDATE', schema:'public', table:'orders' }, payload => {
        setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o))
      })
      .subscribe()
  }

  async function updateStatus(order, newStatus) {
    try {
      await supabase.from('orders').update({ status: newStatus, updated_at: new Date().toISOString() }).eq('id', order.id)
      await supabase.from('order_status_history').insert({ order_id: order.id, status: newStatus })

      // Notify customer
      const msgs = {
        preparing: { title:'Your order is being prepared! 👨‍🍳', body:`Order #${order.order_number} is now being prepared.` },
        ready:     { title:'Your order is ready! ✅', body:`Order #${order.order_number} is ready for pickup. Come grab it!` },
        completed: { title:'Order completed! 🎉', body:`Thanks for visiting Haifa Cafe!` },
        cancelled: { title:'Order cancelled', body:`Order #${order.order_number} has been cancelled.` },
      }
      if (msgs[newStatus] && order.user_id) {
        await sendNotification(order.user_id, msgs[newStatus].title, msgs[newStatus].body, 'order')
      }

      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: newStatus } : o))
      showToast(`Order #${order.order_number} → ${STATUS_LABELS[newStatus]}`)
    } catch { showToast('Failed to update order') }
  }

  async function handleRefund(refund, action, amount) {
    try {
      await supabase.from('refund_requests').update({ status: action, refund_amount: amount, resolved_at: new Date().toISOString() }).eq('id', refund.id)
      const msgs = { approved_full:'Your refund has been approved! 💰', approved_partial:`A partial refund of $${amount} has been approved.`, store_credit:'Store credit has been added to your account.', rejected:'Your refund request has been reviewed.' }
      await sendNotification(refund.user_id, 'Refund Update', msgs[action], 'refund')
      showToast('Refund processed!')
      fetchRefunds()
    } catch { showToast('Failed to process refund') }
  }

  const activeOrders = orders.filter(o => ['received','preparing','ready'].includes(o.status))
  const displayOrders = filter === 'active' ? activeOrders : orders

  return (
    <div className="screen fade-up">
      <div style={{ background:'#111', padding:'16px 20px', display:'flex', alignItems:'center', gap:12, position:'sticky', top:0, zIndex:10 }}>
        <button onClick={onBack} style={{ background:'rgba(255,255,255,0.15)', border:'none', borderRadius:8, padding:'8px 14px', color:'#fff', fontSize:13, cursor:'pointer' }}>← Back</button>
        <div style={{ flex:1, fontFamily:'var(--font-display)', fontSize:18, color:'#fff' }}>Orders</div>
        <div style={{ background:'var(--green)', borderRadius:20, padding:'3px 10px', fontSize:12, fontWeight:700, color:'#fff' }}>{activeOrders.length} active</div>
      </div>

      {/* View tabs */}
      <div style={{ display:'flex', gap:0, borderBottom:'0.5px solid rgba(0,0,0,0.08)' }}>
        {[['queue','📋 Queue'],['kitchen','👨‍🍳 Kitchen'],['refunds',`💰 Refunds${refunds.length>0?` (${refunds.length})`:''}`]].map(([v,l])=>(
          <button key={v} onClick={()=>setView(v)} style={{ flex:1, padding:'12px 0', fontSize:13, fontWeight:view===v?600:400, color:view===v?'var(--green)':'#888', background:'#fff', border:'none', borderBottom:view===v?'2px solid var(--green)':'2px solid transparent', cursor:'pointer' }}>{l}</button>
        ))}
      </div>

      {/* QUEUE VIEW */}
      {view==='queue' && (
        <div style={{ padding:16 }}>
          <div style={{ display:'flex', gap:8, marginBottom:14 }}>
            {[['active','Active'],['all','All Orders']].map(([f,l])=>(
              <button key={f} onClick={()=>setFilter(f)} style={{ flex:1, padding:'8px', borderRadius:10, fontSize:12, fontWeight:500, background:filter===f?'var(--dark)':'var(--light)', color:filter===f?'#fff':'var(--dark)', border:'none', cursor:'pointer' }}>{l}</button>
            ))}
          </div>

          {loading && <div style={{ textAlign:'center', color:'#aaa', padding:24 }}>Loading orders…</div>}

          {displayOrders.length===0 && !loading && (
            <div style={{ textAlign:'center', padding:48, color:'#aaa' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>📋</div>
              <div>No {filter==='active'?'active ':' '}orders</div>
            </div>
          )}

          {displayOrders.map(order=>(
            <div key={order.id} style={{ background:'#fff', borderRadius:16, border:'0.5px solid rgba(0,0,0,0.08)', marginBottom:12, overflow:'hidden' }}>
              {/* Order header */}
              <div style={{ background:STATUS_BG[order.status], padding:'12px 16px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ fontFamily:'var(--font-display)', fontSize:22, color:'var(--dark)' }}>#{order.order_number}</div>
                  <div style={{ fontSize:11, padding:'3px 10px', borderRadius:20, background:STATUS_COLORS[order.status], color:'#fff', fontWeight:600 }}>
                    {STATUS_LABELS[order.status]}
                  </div>
                  {order.pickup_type==='asap' && <div style={{ fontSize:11, padding:'3px 10px', borderRadius:20, background:'#b8860b', color:'#fff', fontWeight:600 }}>⚡ ASAP</div>}
                </div>
                <div style={{ fontSize:12, color:'#888' }}>{timeAgo(order.created_at)}</div>
              </div>

              {/* Customer + items */}
              <div style={{ padding:'12px 16px' }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:500 }}>{order.profiles?.name || 'Customer'}</div>
                    {order.profiles?.phone && <div style={{ fontSize:11, color:'#888' }}>{order.profiles.phone}</div>}
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontSize:14, fontWeight:700, color:'var(--green)' }}>${order.total?.toFixed(2)}</div>
                    <div style={{ fontSize:11, color:'#aaa' }}>{order.payment_method?.replace(/_/g,' ')}</div>
                  </div>
                </div>

                <div style={{ background:'var(--light)', borderRadius:10, padding:'10px 12px', marginBottom:12 }}>
                  {order.items?.map((item, i) => (
                    <div key={i} style={{ fontSize:13, padding:'4px 0', borderBottom: i<order.items.length-1?'0.5px solid rgba(0,0,0,0.06)':'none' }}>
                      <span style={{ fontWeight:500 }}>{item.qty>1?`${item.qty}× `:''}{item.name}</span>
                      {item.size && <span style={{ color:'#888' }}> · {item.size==='R'?'Reg':'Lg'}</span>}
                      {item.flavor && <span style={{ color:'#888' }}> · {item.flavor}</span>}
                      {item.addons?.length>0 && <span style={{ color:'#888' }}> + {item.addons.map(a=>a.name).join(', ')}</span>}
                      {item.note && <div style={{ fontSize:11, color:'var(--danger)', marginTop:2 }}>📝 {item.note}</div>}
                    </div>
                  ))}
                </div>

                <div style={{ fontSize:12, color:'#888', marginBottom:10 }}>
                  🕐 {order.pickup_time || 'ASAP'}
                </div>

                {/* Action buttons */}
                <div style={{ display:'flex', gap:8 }}>
                  {STATUS_FLOW[order.status] && (
                    <button onClick={()=>updateStatus(order, STATUS_FLOW[order.status])} style={{ flex:2, padding:'11px', borderRadius:12, background:'var(--green)', color:'#fff', border:'none', cursor:'pointer', fontSize:13, fontWeight:600 }}>
                      {{preparing:'Start Preparing', ready:'Mark Ready', completed:'Complete'}[STATUS_FLOW[order.status]] || `→ ${STATUS_LABELS[STATUS_FLOW[order.status]]}`}
                    </button>
                  )}
                  {['received','preparing'].includes(order.status) && (
                    <button onClick={()=>updateStatus(order,'cancelled')} style={{ flex:1, padding:'11px', borderRadius:12, background:'#fde8e8', color:'var(--danger)', border:'none', cursor:'pointer', fontSize:13, fontWeight:500 }}>Cancel</button>
                  )}
                  {order.status==='completed' && (
                    <button onClick={()=>updateStatus(order,'completed')} style={{ flex:1, padding:'11px', borderRadius:12, background:'var(--light)', color:'var(--green)', border:'none', cursor:'pointer', fontSize:13 }}>✓ Done</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* KITCHEN VIEW */}
      {view==='kitchen' && (
        <div style={{ padding:16 }}>
          <div style={{ fontSize:12, color:'#888', marginBottom:14, textAlign:'center' }}>Simplified view for baristas — preparing orders only</div>
          {orders.filter(o=>o.status==='preparing').length===0 && (
            <div style={{ textAlign:'center', padding:48, color:'#aaa' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>☕</div>
              <div>No orders being prepared</div>
            </div>
          )}
          {orders.filter(o=>o.status==='preparing').map(order=>(
            <div key={order.id} style={{ background:'var(--dark)', borderRadius:16, padding:20, marginBottom:12, color:'#fff' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
                <div style={{ fontFamily:'var(--font-display)', fontSize:36, color:'var(--gold)' }}>#{order.order_number}</div>
                {order.pickup_type==='asap' && <div style={{ background:'#b8860b', borderRadius:20, padding:'4px 12px', fontSize:12, fontWeight:700 }}>⚡ ASAP</div>}
              </div>
              {order.items?.map((item, i) => (
                <div key={i} style={{ padding:'10px 0', borderBottom:'0.5px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize:18, fontWeight:600 }}>{item.qty>1?`${item.qty}× `:''}{item.name}</div>
                  {item.size && <div style={{ fontSize:14, color:'rgba(255,255,255,0.6)', marginTop:3 }}>{item.size==='R'?'Regular':'Large'}</div>}
                  {item.flavor && <div style={{ fontSize:14, color:'var(--gold)', marginTop:3 }}>{item.flavor}</div>}
                  {item.addons?.map(a=>(
                    <div key={a.id} style={{ fontSize:13, color:'rgba(255,255,255,0.7)', marginTop:2 }}>+ {a.name}</div>
                  ))}
                  {item.note && <div style={{ fontSize:14, color:'#ff9999', marginTop:4, fontWeight:500 }}>📝 {item.note}</div>}
                </div>
              ))}
              <button onClick={()=>updateStatus(order,'ready')} style={{ width:'100%', marginTop:16, padding:'14px', borderRadius:12, background:'var(--green)', color:'#fff', border:'none', cursor:'pointer', fontSize:16, fontWeight:700 }}>
                ✓ Mark Ready for Pickup
              </button>
            </div>
          ))}
        </div>
      )}

      {/* REFUNDS VIEW */}
      {view==='refunds' && (
        <div style={{ padding:16 }}>
          {refunds.length===0 && <div style={{ textAlign:'center', padding:48, color:'#aaa' }}><div style={{ fontSize:40, marginBottom:12 }}>💰</div><div>No pending refund requests</div></div>}
          {refunds.map(refund=>(
            <div key={refund.id} className="card" style={{ marginBottom:12 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                <div style={{ fontWeight:500 }}>Order #{refund.orders?.order_number}</div>
                <div style={{ fontSize:13, fontWeight:600, color:'var(--green)' }}>${refund.orders?.total?.toFixed(2)}</div>
              </div>
              <div style={{ fontSize:13, color:'#555', marginBottom:4 }}><strong>{refund.profiles?.name}</strong></div>
              <div style={{ fontSize:13, color:'#888', marginBottom:8 }}>Reason: {refund.reason}</div>
              {refund.comments && <div style={{ fontSize:12, color:'#aaa', marginBottom:10 }}>"{refund.comments}"</div>}
              <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                <button onClick={()=>handleRefund(refund,'approved_full',refund.orders?.total)} style={{ flex:1, padding:'9px', borderRadius:10, background:'var(--light)', color:'var(--green)', border:'none', cursor:'pointer', fontSize:12, fontWeight:600 }}>Full Refund</button>
                <button onClick={()=>handleRefund(refund,'store_credit',refund.orders?.total)} style={{ flex:1, padding:'9px', borderRadius:10, background:'#fff8e0', color:'#b8860b', border:'none', cursor:'pointer', fontSize:12, fontWeight:600 }}>Store Credit</button>
                <button onClick={()=>handleRefund(refund,'rejected',0)} style={{ flex:1, padding:'9px', borderRadius:10, background:'#fde8e8', color:'var(--danger)', border:'none', cursor:'pointer', fontSize:12, fontWeight:600 }}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
