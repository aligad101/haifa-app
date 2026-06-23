import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useAuth } from '../context/AuthContext'

const REFRESH = 60

export default function ScanPage() {
  const { user, profile } = useAuth()
  const [timeLeft,      setTimeLeft     ] = useState(REFRESH)
  const [qrValue,       setQrValue      ] = useState('')
  // Generate QR — simple JSON with user_id, readable by scanner
  function buildQR() {
    const payload = JSON.stringify({ user_id: user?.id })
    console.log('QR payload:', payload) // debug
    setQrValue(payload)
    setTimeLeft(REFRESH)
  }

  useEffect(() => {
    if (!user?.id) return
    buildQR()
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { buildQR(); return REFRESH }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [user?.id])

  const pct = (timeLeft / REFRESH) * 100

  return (
    <div className="screen fade-up">
      <div style={{ background:'var(--dark)', padding:'20px', color:'#fff' }}>
        <div style={{ fontFamily:'var(--font-display)', fontSize:22, fontWeight:500 }}>My QR Code</div>
        <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginTop:4 }}>Show this to the barista to earn points</div>
      </div>

      <div style={{ padding:'24px 20px', display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>

        {/* QR card */}
        <div className="card" style={{ width:'100%', display:'flex', flexDirection:'column', alignItems:'center', gap:16, padding:'24px 20px' }}>
          <div style={{ background:'var(--dark)', padding:18, borderRadius:14 }}>
            {qrValue
              ? <QRCodeSVG value={qrValue} size={200} bgColor="#1a2e1a" fgColor="#e8f0e8" level="H"/>
              : <div style={{ width:200, height:200, display:'flex', alignItems:'center', justifyContent:'center', color:'rgba(255,255,255,0.3)', fontSize:13 }}>Loading…</div>
            }
          </div>

          {/* Countdown */}
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
            <div style={{ position:'relative', width:44, height:44 }}>
              <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform:'rotate(-90deg)' }}>
                <circle cx="22" cy="22" r="18" fill="none" stroke="var(--light)" strokeWidth="4"/>
                <circle cx="22" cy="22" r="18" fill="none" stroke="var(--green)" strokeWidth="4"
                  strokeDasharray={`${2*Math.PI*18}`}
                  strokeDashoffset={`${2*Math.PI*18*(1-pct/100)}`}
                  style={{ transition:'stroke-dashoffset 1s linear' }}
                />
              </svg>
              <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:600, color:'var(--dark)' }}>{timeLeft}</div>
            </div>
            <div style={{ fontSize:11, color:'#aaa' }}>Refreshes in {timeLeft}s</div>
          </div>

          <div style={{ textAlign:'center' }}>
            <div style={{ fontFamily:'var(--font-display)', fontSize:19 }}>{profile?.name}</div>
            <div style={{ fontSize:13, color:'#888', marginTop:3 }}>{(profile?.points ?? 0).toLocaleString()} points</div>
            <div style={{ marginTop:8, display:'inline-block', background:'var(--light)', padding:'4px 14px', borderRadius:20, fontSize:12, fontWeight:500, color:'var(--green)' }}>
              {profile?.tier==='gold'?'★ Gold':profile?.tier==='regular'?'⭐ Regular':'Member'}
            </div>
          </div>
        </div>

        {/* How it works */}
        <div className="card" style={{ width:'100%', padding:'14px 16px' }}>
          <div style={{ fontSize:13, fontWeight:500, marginBottom:8 }}>How it works</div>
          {[
            {icon:'1️⃣', text:'Order at the counter'},
            {icon:'2️⃣', text:'Show this QR to the barista'},
            {icon:'3️⃣', text:'Points added instantly!'},
          ].map(s=>(
            <div key={s.icon} style={{ display:'flex', gap:10, alignItems:'center', padding:'4px 0', fontSize:13, color:'#555' }}>
              <span>{s.icon}</span><span>{s.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
