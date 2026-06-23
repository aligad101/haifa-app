import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useLang, LangToggle } from '../context/LangContext'
import { IS_DEMO, supabase } from '../supabase'

// ── Input limits ──────────────────────────────────────────────
const LIMITS = {
  email:    { max: 254 },
  password: { min: 8, max: 72 },
  name:     { min: 2, max: 50 },
  phone:    { max: 15 },
}

// ── Birthday Picker ───────────────────────────────────────────
const MONTH_NAMES_EN = ['January','February','March','April','May','June','July','August','September','October','November','December']
const MONTH_NAMES_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
function daysInMonth(m,y){ return new Date(y,m,0).getDate() }

function BirthdayPicker({ onChange, lang }) {
  const MONTHS = lang === 'ar' ? MONTH_NAMES_AR : MONTH_NAMES_EN
  const now = new Date()
  const [month,setMonth] = useState(now.getMonth()+1)
  const [day,  setDay  ] = useState(now.getDate())
  const [year, setYear ] = useState(now.getFullYear())
  const years = Array.from({length:100},(_,i)=>now.getFullYear()-i)
  useEffect(()=>{ onChange({month:now.getMonth()+1,day:now.getDate(),year:now.getFullYear()}) },[])
  function hM(e){ const m=parseInt(e.target.value); const sd=Math.min(day,daysInMonth(m,year)); setMonth(m);setDay(sd);onChange({month:m,day:sd,year}) }
  function hD(e){ const d=parseInt(e.target.value); setDay(d);onChange({month,day:d,year}) }
  function hY(e){ const y=parseInt(e.target.value); const sd=Math.min(day,daysInMonth(month,y)); setYear(y);setDay(sd);onChange({month,day:sd,year:y}) }
  const sel={padding:'13px 4px',fontSize:15,color:'var(--dark)',background:'#fff',border:'none',outline:'none',WebkitAppearance:'none',appearance:'none',cursor:'pointer',textAlign:'center',width:'100%'}
  return (
    <div style={{display:'flex',border:'0.5px solid rgba(0,0,0,0.15)',borderRadius:'var(--radius-sm)',overflow:'hidden',background:'#fff',marginTop:6}}>
      <select value={month} onChange={hM} style={{...sel,flex:2,borderRight:'0.5px solid rgba(0,0,0,0.08)'}}>{MONTHS.map((n,i)=><option key={i+1} value={i+1}>{n}</option>)}</select>
      <select value={day}   onChange={hD} style={{...sel,flex:1,borderRight:'0.5px solid rgba(0,0,0,0.08)'}}>{Array.from({length:daysInMonth(month,year)},(_,i)=>i+1).map(d=><option key={d} value={d}>{d}</option>)}</select>
      <select value={year}  onChange={hY} style={{...sel,flex:1.5}}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select>
    </div>
  )
}

// ── Password validator ────────────────────────────────────────
function validatePassword(pw) {
  return { length:pw.length>=8, upper:/[A-Z]/.test(pw), number:/[0-9]/.test(pw), special:/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pw) }
}
function PasswordRequirements({ password, t }) {
  const v = validatePassword(password)
  return (
    <div style={{marginTop:8,display:'flex',flexDirection:'column',gap:5}}>
      {[{k:'length',l:t.pwLength},{k:'upper',l:t.pwUpper},{k:'number',l:t.pwNumber},{k:'special',l:t.pwSpecial}].map(it=>(
        <div key={it.k} style={{display:'flex',alignItems:'center',gap:7,fontSize:12}}>
          <div style={{width:16,height:16,borderRadius:'50%',flexShrink:0,background:v[it.k]?'var(--green)':'#e8e8e8',display:'flex',alignItems:'center',justifyContent:'center',transition:'background 0.2s'}}>
            {v[it.k]&&<span style={{color:'#fff',fontSize:10,fontWeight:700}}>✓</span>}
          </div>
          <span style={{color:v[it.k]?'var(--green)':'#999'}}>{it.l}</span>
        </div>
      ))}
    </div>
  )
}

function validateEmail(email) {
  if (!email || email.length > 254) return false
  return /^[^\s@]+@[^\s@]{2,}\.[a-zA-Z]{2,}$/.test(email)
}

// ── Password input with eye ───────────────────────────────────
function PasswordInput({ value, onChange, placeholder, style={} }) {
  const [show, setShow] = useState(false)
  return (
    <div style={{position:'relative',marginTop:6}}>
      <input className="input-field" type={show?'text':'password'} placeholder={placeholder} value={value} onChange={onChange} style={{paddingRight:44,...style}}/>
      <button type="button" onClick={()=>setShow(s=>!s)} style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',padding:4,color:'#aaa',display:'flex',alignItems:'center'}}>
        {show
          ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        }
      </button>
    </div>
  )
}

// ── Countries ─────────────────────────────────────────────────
const COUNTRIES = [
  {flag:'🇨🇦',name:'Canada',       code:'+1',  len:10,fmt:'(###) ###-####'},
  {flag:'🇺🇸',name:'United States', code:'+1',  len:10,fmt:'(###) ###-####'},
  {flag:'🇬🇧',name:'United Kingdom',code:'+44', len:10,fmt:'#### ######'},
  {flag:'🇦🇺',name:'Australia',     code:'+61', len:9, fmt:'### ### ###'},
  {flag:'🇦🇪',name:'UAE',           code:'+971',len:9, fmt:'## ### ####'},
  {flag:'🇸🇦',name:'Saudi Arabia',  code:'+966',len:9, fmt:'## ### ####'},
  {flag:'🇯🇴',name:'Jordan',        code:'+962',len:9, fmt:'# ### ####'},
  {flag:'🇸🇾',name:'Syria',         code:'+963',len:9, fmt:'### ### ###'},
  {flag:'🇮🇶',name:'Iraq',          code:'+964',len:10,fmt:'### ### ####'},
  {flag:'🇪🇬',name:'Egypt',         code:'+20', len:10,fmt:'### ### ####'},
  {flag:'🇩🇪',name:'Germany',       code:'+49', len:10,fmt:'#### #######'},
  {flag:'🇫🇷',name:'France',        code:'+33', len:9, fmt:'# ## ## ## ##'},
  {flag:'🇮🇳',name:'India',         code:'+91', len:10,fmt:'##### #####'},
  {flag:'🇵🇰',name:'Pakistan',      code:'+92', len:10,fmt:'### #######'},
  {flag:'🇱🇧',name:'Lebanon',       code:'+961',len:8, fmt:'## ### ###'},
  {flag:'🇲🇦',name:'Morocco',       code:'+212',len:9, fmt:'## ### ####'},
  {flag:'🇹🇷',name:'Turkey',        code:'+90', len:10,fmt:'### ### ####'},
]

function formatPhone(digits, fmt) {
  let result='', di=0
  for (let i=0; i<fmt.length; i++) {
    if (fmt[i]==='#') { if(di>=digits.length) break; result+=digits[di++] }
    else { if(di===0&&digits.length===0) break; result+=fmt[i] }
  }
  return result
}

// ── OTP boxes ─────────────────────────────────────────────────
function OTPBoxes({ code, setCode }) {
  const refs = Array.from({length:6},()=>useRef(null))
  function handleKey(i,e){ if(e.key==='Backspace'){e.preventDefault();const nc=code.slice(0,i)+code.slice(i+1);setCode(nc.slice(0,i));if(i>0)refs[i-1].current?.focus()} }
  function handleChange(i,e){ const val=e.target.value.replace(/\D/g,'');if(!val)return;const nc=(code.slice(0,i)+val[val.length-1]+code.slice(i+1)).slice(0,6);setCode(nc);if(i<5)refs[i+1].current?.focus() }
  function handlePaste(e){ const p=e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);if(p)setCode(p);e.preventDefault() }
  return (
    <div style={{display:'flex',gap:8,justifyContent:'center'}}>
      {Array.from({length:6},(_,i)=>(
        <input key={i} ref={refs[i]} type="text" inputMode="numeric" maxLength={1} value={code[i]||''}
          onChange={e=>handleChange(i,e)} onKeyDown={e=>handleKey(i,e)} onPaste={handlePaste}
          style={{width:44,height:54,borderRadius:10,textAlign:'center',fontSize:22,fontWeight:600,border:`1.5px solid ${code[i]?'var(--green)':'rgba(0,0,0,0.15)'}`,outline:'none',background:'#fff',color:'var(--dark)',transition:'border-color 0.15s'}}
          autoFocus={i===0}
        />
      ))}
    </div>
  )
}

// ── Phone + OTP step ──────────────────────────────────────────
function PhoneOTPStep({ phone, setPhone, country, setCountry, onVerify, loading, checkPhoneExists, t }) {
  const [showDrop,   setShowDrop  ] = useState(false)
  const [digits,     setDigits    ] = useState('')
  const [sent,       setSent      ] = useState(false)
  const [sending,    setSending   ] = useState(false)
  const [code,       setCode      ] = useState('')
  const [cooldown,   setCooldown  ] = useState(0)
  const [attempts,   setAttempts  ] = useState(0)
  const [phoneError, setPhoneError] = useState('')
  const [checking,   setChecking  ] = useState(false)
  const dropRef = useRef(null)
  const timer   = useRef(null)

  useEffect(()=>{
    if(!showDrop) return
    const handle = e=>{ if(dropRef.current&&!dropRef.current.contains(e.target))setShowDrop(false) }
    const tid = setTimeout(()=>document.addEventListener('mousedown',handle),100)
    return ()=>{ clearTimeout(tid); document.removeEventListener('mousedown',handle) }
  },[showDrop])

  function startCooldown(s){ setCooldown(s); timer.current=setInterval(()=>setCooldown(c=>{if(c<=1){clearInterval(timer.current);return 0}return c-1}),1000) }

  async function handlePhoneBlur() {
    if(digits.length < country.len-1) return
    setChecking(true)
    try { const exists=await checkPhoneExists(country.code+digits); if(exists)setPhoneError('This phone number is already linked to an account.') }
    catch{}finally{setChecking(false)}
  }

  async function sendCode() {
    if(phoneError||attempts>=3) return
    // Enforce max 15 digits E.164
    if((country.code+digits).replace(/\D/g,'').length > 15) return setPhoneError('Phone number too long')
    const exists=await checkPhoneExists(country.code+digits)
    if(exists){ setPhoneError('This phone number is already linked to an account.'); return }
    setPhone(country.code+digits); setSending(true); setAttempts(a=>a+1)
    setTimeout(()=>{ setSent(true); setSending(false); startCooldown(60) }, 800)
  }

  const isValid = digits.length===country.len && !phoneError
  const formatted = formatPhone(digits, country.fmt)

  return (
    <div style={{display:'flex',flexDirection:'column',gap:14}}>
      <div>
        <div className="input-label">{t.phoneNumber}</div>
        <div ref={dropRef} style={{display:'flex',border:'0.5px solid rgba(0,0,0,0.15)',borderRadius:'var(--radius-sm)',overflow:'visible',background:'#fff',marginTop:6,position:'relative'}}>
          <button type="button" onClick={()=>setShowDrop(!showDrop)} style={{display:'flex',alignItems:'center',gap:5,padding:'13px 10px',background:'#f8f8f8',border:'none',borderRight:'0.5px solid rgba(0,0,0,0.1)',cursor:'pointer',flexShrink:0,fontSize:14,borderRadius:'var(--radius-sm) 0 0 var(--radius-sm)',whiteSpace:'nowrap'}}>
            <span style={{fontSize:18}}>{country.flag}</span>
            <span style={{fontSize:13,color:'#555'}}>{country.code}</span>
            <span style={{fontSize:9,color:'#aaa'}}>▼</span>
          </button>
          <input type="tel" placeholder={country.fmt.replace(/#/g,'0')} value={formatted}
            onChange={e=>{setDigits(e.target.value.replace(/\D/g,'').slice(0,country.len));setPhoneError('')}}
            onBlur={handlePhoneBlur} disabled={sent}
            style={{flex:1,padding:'13px 12px',border:'none',outline:'none',fontSize:15,background:sent?'#f8f8f8':'transparent',color:'var(--dark)',borderRadius:'0 var(--radius-sm) var(--radius-sm) 0'}}
          />
          {showDrop && (
            <div style={{position:'absolute',top:'100%',left:0,background:'#fff',border:'0.5px solid rgba(0,0,0,0.12)',borderRadius:10,zIndex:100,overflow:'auto',maxHeight:220,boxShadow:'0 4px 20px rgba(0,0,0,0.12)',minWidth:220,marginTop:4}}>
              {COUNTRIES.map((c,i)=>(
                <button key={i} type="button" onClick={()=>{setCountry(c);setDigits('');setPhoneError('');setShowDrop(false)}} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',width:'100%',background:c.name===country.name?'var(--light)':'#fff',border:'none',cursor:'pointer',fontSize:13,color:'var(--dark)'}}>
                  <span style={{fontSize:16}}>{c.flag}</span><span style={{flex:1,textAlign:'left'}}>{c.name}</span><span style={{color:'#888'}}>{c.code}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {phoneError&&<div style={{fontSize:12,color:'#e74c3c',marginTop:5,display:'flex',alignItems:'center',gap:4}}><span>⚠</span>{phoneError}</div>}
        {checking&&<div style={{fontSize:12,color:'#aaa',marginTop:5}}>Checking…</div>}
      </div>
      {!sent ? (
        <button onClick={sendCode} disabled={sending||!isValid||!!phoneError||checking} className="btn-primary" type="button" style={{opacity:(!isValid||!!phoneError||checking)?0.5:1}}>
          {sending?'Sending…':t.sendCode}
        </button>
      ) : (
        <>
          <div style={{textAlign:'center',fontSize:13,color:'#666'}}>
            {IS_DEMO&&<div style={{color:'#aaa',fontSize:12}}>Demo mode — use <strong>123456</strong></div>}
          </div>
          <OTPBoxes code={code} setCode={setCode}/>
          <button onClick={()=>{if(IS_DEMO&&code==='123456')onVerify();else if(IS_DEMO)alert('Demo: 123456');else onVerify()}}
            disabled={loading||code.length<6} className="btn-primary" type="button" style={{opacity:code.length<6||loading?0.5:1}}>
            {loading?'…':t.verifyCreate}
          </button>
          <div style={{textAlign:'center'}}>
            {cooldown>0?<span style={{fontSize:12,color:'#aaa'}}>Resend in {cooldown}s</span>
              :<button onClick={()=>{clearInterval(timer.current);setSent(false);setCode('');setTimeout(sendCode,100)}} type="button" style={{fontSize:12,color:'var(--green)',background:'none',border:'none',cursor:'pointer'}}>Resend code</button>}
          </div>
          <button onClick={()=>{clearInterval(timer.current);setSent(false);setCode('');setDigits('')}} type="button" style={{fontSize:12,color:'#888',background:'none',border:'none',cursor:'pointer',textAlign:'center'}}>{t.changeNumber}</button>
        </>
      )}
    </div>
  )
}

// ── Login 2FA ─────────────────────────────────────────────────
function Login2FAScreen({ phone, onVerify, onBack, loading, t }) {
  const [code,      setCode     ] = useState('')
  const [cooldown,  setCooldown ] = useState(60)
  const [submitted, setSubmitted] = useState(false)
  const timer = useRef(null)
  useEffect(()=>{
    timer.current=setInterval(()=>setCooldown(c=>{if(c<=1){clearInterval(timer.current);return 0}return c-1}),1000)
    return ()=>clearInterval(timer.current)
  },[])
  const maskedPhone = phone ? phone.slice(0,-4).replace(/\d/g,'*')+phone.slice(-4) : 'your phone'
  function handleVerify(){
    if(submitted||loading||code.length<6) return
    setSubmitted(true)
    if(IS_DEMO&&code==='123456'){onVerify();return}
    if(IS_DEMO){alert('Demo: 123456');setSubmitted(false);return}
    onVerify()
  }
  return (
    <div style={{display:'flex',flexDirection:'column',gap:18}}>
      <div style={{textAlign:'center'}}>
        <div style={{fontSize:36,marginBottom:10}}>🔐</div>
        <div style={{fontFamily:'var(--font-display)',fontSize:20}}>{t.verification}</div>
        <div style={{fontSize:13,color:'#888',marginTop:6}}>{IS_DEMO?<>Demo — use <strong>123456</strong></>:`Code sent to ${maskedPhone}`}</div>
      </div>
      <OTPBoxes code={code} setCode={setCode}/>
      <button onClick={handleVerify} disabled={loading||code.length<6||submitted} className="btn-primary" type="button" style={{opacity:code.length<6||loading||submitted?0.5:1}}>
        {loading||submitted?'…':t.confirmSignIn}
      </button>
      <div style={{textAlign:'center'}}>
        {cooldown>0?<span style={{fontSize:12,color:'#aaa'}}>Resend in {cooldown}s</span>
          :<button type="button" style={{fontSize:12,color:'var(--green)',background:'none',border:'none',cursor:'pointer'}}>Resend</button>}
      </div>
      <button onClick={()=>{setSubmitted(false);setCode('');onBack()}} type="button" style={{fontSize:12,color:'var(--green)',background:'none',border:'none',cursor:'pointer',textAlign:'center'}}>{t.backToSignIn}</button>
    </div>
  )
}

// ── Forgot Password ───────────────────────────────────────────
function ForgotPasswordScreen({ onBack, t }) {
  const { showToast } = useToast()
  const [email,   setEmail  ] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent   ] = useState(false)

  async function send() {
    if (!email) return
    setLoading(true)
    try {
      await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: window.location.origin + '?reset=1'
      })
      setSent(true)
    } catch {}
    finally { setLoading(false) }
  }

  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <div style={{textAlign:'center'}}>
        <div style={{fontSize:36,marginBottom:8}}>🔑</div>
        <div style={{fontFamily:'var(--font-display)',fontSize:20}}>{t.forgotTitle}</div>
        <div style={{fontSize:13,color:'#888',marginTop:6}}>{t.forgotDesc}</div>
      </div>
      {sent ? (
        <div style={{background:'var(--light)',borderRadius:12,padding:'14px',fontSize:13,color:'var(--green)',textAlign:'center'}}>
          ✓ {t.resetSent}
        </div>
      ) : (
        <>
          <div>
            <div className="input-label">{t.email}</div>
            <input className="input-field" type="email" placeholder={t.emailPlaceholder} value={email} onChange={e=>setEmail(e.target.value)} style={{marginTop:6}}/>
          </div>
          <button onClick={send} disabled={loading||!email} className="btn-primary" style={{opacity:!email?0.5:1}}>
            {loading?'…':t.sendResetLink}
          </button>
        </>
      )}
      <button onClick={onBack} type="button" style={{fontSize:12,color:'var(--green)',background:'none',border:'none',cursor:'pointer',textAlign:'center'}}>{t.back}</button>
    </div>
  )
}

// ── Reset Password Page (shown when ?reset=1 in URL) ──────────
function ResetPasswordScreen({ t }) {
  const { showToast } = useToast()
  const [pw,      setPw     ] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [done,    setDone   ] = useState(false)
  const pwValid = Object.values(validatePassword(pw)).every(Boolean)

  async function update() {
    if (pw !== confirm) return showToast(t.passwordMismatch)
    if (!pwValid)       return showToast('Password does not meet requirements')
    if (pw.length > 72) return showToast('Password too long (max 72 chars)')
    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: pw })
      if (error) throw error
      setDone(true)
      showToast(t.passwordUpdated)
      setTimeout(() => window.location.href = '/', 2000)
    } catch(e) { showToast(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div style={{minHeight:'100dvh',background:'var(--cream)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:24}}>
      <div className="card" style={{width:'100%',maxWidth:400,padding:24}}>
        <div style={{textAlign:'center',marginBottom:20}}>
          <div style={{fontSize:36,marginBottom:8}}>🔒</div>
          <div style={{fontFamily:'var(--font-display)',fontSize:22}}>{t.forgotTitle}</div>
        </div>
        {done ? (
          <div style={{textAlign:'center',color:'var(--green)',fontSize:14}}>✓ {t.passwordUpdated}</div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:14}}>
            <div><div className="input-label">{t.newPassword}</div><PasswordInput value={pw} onChange={e=>setPw(e.target.value)} placeholder={t.passwordPlaceholder}/><PasswordRequirements password={pw} t={t}/></div>
            <div><div className="input-label">{t.confirmPassword}</div><PasswordInput value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder={t.passwordPlaceholder}/></div>
            <button onClick={update} disabled={loading||!pwValid} className="btn-primary" style={{opacity:!pwValid?0.5:1}}>{loading?'…':t.updatePassword}</button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────────
export default function AuthPage() {
  const { signUp, signInStep1, signInStep2Complete, needs2FA, pendingUser } = useAuth()
  const { checkEmailExists, checkPhoneExists } = useAuth()
  const { showToast } = useToast()
  const { t, lang } = useLang()
  const [mode,    setMode   ] = useState('login')
  const [loading, setLoading] = useState(false)
  const [step,    setStep   ] = useState(1)
  const [form,    setForm   ] = useState({ name:'', email:'', password:'' })
  const [birthday,setBirthday]=useState(null)
  const [phone,   setPhone  ] = useState('')
  const [country, setCountry] = useState(COUNTRIES[0])
  const [errors,  setErrors ] = useState({name:'',email:'',password:''})
  const [checkingEmail, setCheckingEmail] = useState(false)
  const [showForgot, setShowForgot] = useState(false)
  const [loginPhone, setLoginPhone] = useState(null)

  // Check if this is a password reset redirect
  const isReset = new URLSearchParams(window.location.search).get('reset') === '1'
  if (isReset) return <ResetPasswordScreen t={t}/>

  const set = k => e => { setForm(f=>({...f,[k]:e.target.value})); setErrors(er=>({...er,[k]:''})) }
  const pwValid    = Object.values(validatePassword(form.password)).every(Boolean)
  const emailValid = validateEmail(form.email)

  async function handleEmailBlur() {
    if (!form.email || !emailValid) return
    setCheckingEmail(true)
    try { const exists=await checkEmailExists(form.email.trim().toLowerCase()); if(exists)setErrors(er=>({...er,email:'This email is already in use. Please sign in instead.'})) }
    catch{}finally{setCheckingEmail(false)}
  }

  function lowerEmail(){ setForm(f=>({...f,email:f.email.trim().toLowerCase()})) }

  async function handleLoginStep1(e) {
    e.preventDefault()
    const email = form.email.trim().toLowerCase()
    setForm(f=>({...f,email}))
    const errs = {}
    if (!email)          errs.email    = 'Please enter your email'
    if (!emailValid)     errs.email    = 'Please enter a valid email'
    if (!form.password)  errs.password = 'Please enter your password'
    if (form.password.length > 72) errs.password = 'Password too long'
    if (Object.keys(errs).length) { setErrors(er=>({...er,...errs})); return }
    setLoading(true)
    try { const phone = await signInStep1(email, form.password); setLoginPhone(phone); setStep(2) }
    catch(err){ setErrors(er=>({...er,password:err.message})) }
    finally { setLoading(false) }
  }

  function handleSignupStep1(e) {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim())         errs.name = 'Please enter your name'
    if (form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters'
    if (form.name.trim().length > 50) errs.name = 'Name too long (max 50 characters)'
    if (!/^[a-zA-Z\u0600-\u06FF\s\-]+$/.test(form.name.trim())) errs.name = 'Name can only contain letters, spaces, and hyphens'
    if (!birthday)       { showToast('Please select your birthday'); return }
    if (!emailValid)     errs.email = 'Please enter a valid email'
    if (form.email.length > 254) errs.email = 'Email too long'
    if (errors.email)    return
    if (!pwValid)        errs.password = 'Password does not meet all requirements'
    if (form.password.length > 72) errs.password = 'Password too long (max 72 characters)'
    if (Object.keys(errs).length) { setErrors(er=>({...er,...errs})); return }
    setLoading(true)
    checkEmailExists(form.email.trim().toLowerCase()).then(exists => {
      setLoading(false)
      if (exists) { setErrors(er=>({...er,email:'This email is already in use.'})); return }
      setStep(2)
    }).catch(()=>{ setLoading(false); setStep(2) })
  }

  async function handlePhoneVerified() {
    setLoading(true)
    try {
      const bdStr = `${birthday.year}-${String(birthday.month).padStart(2,'0')}-${String(birthday.day).padStart(2,'0')}`
      await signUp(form.email.trim().toLowerCase(), form.password, form.name.trim(), bdStr, phone)
      showToast('Welcome! You got 50 bonus points 🎉')
    } catch(err){
      if(err.message==='EMAIL_EXISTS'){setStep(1);setErrors(er=>({...er,email:'This email is already in use.'}))}
      else if(err.message==='PHONE_EXISTS')showToast('This phone number is already linked to an account.')
      else showToast(err.message)
    } finally { setLoading(false) }
  }

  if (needs2FA) return (
    <div style={{minHeight:'100dvh',background:'var(--cream)',display:'flex',flexDirection:'column'}}>
      <div style={{background:'var(--dark)',padding:'48px 24px 36px',textAlign:'center',color:'#fff',position:'relative'}}>
        <div style={{position:'absolute',top:16,right:16}}><LangToggle/></div>
        <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',letterSpacing:2,textTransform:'uppercase',marginBottom:8}}>{t.coffeeAndBooks}</div>
        <div style={{fontFamily:'var(--font-display)',fontSize:42,fontWeight:500}}>{t.haifaCafe}</div>
      </div>
      <div style={{flex:1,padding:'24px 20px 40px'}}>
        <div className="card fade-up" style={{padding:'24px 20px'}}>
          <Login2FAScreen phone={pendingUser?.phone} onVerify={async()=>{ setLoading(true); try{await signInStep2Complete()}catch(e){showToast(e.message)}finally{setLoading(false)} }} onBack={()=>{}} loading={loading} t={t}/>
        </div>
      </div>
    </div>
  )

  return (
    <div style={{minHeight:'100dvh',background:'var(--cream)',display:'flex',flexDirection:'column'}}>
      <div style={{background:'var(--dark)',padding:'48px 24px 36px',textAlign:'center',color:'#fff',position:'relative'}}>
        <div style={{position:'absolute',top:16,right:16}}><LangToggle/></div>
        <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',letterSpacing:2,textTransform:'uppercase',marginBottom:8}}>{t.coffeeAndBooks}</div>
        <div style={{fontFamily:'var(--font-display)',fontSize:42,fontWeight:500}}>{t.haifaCafe}</div>
      </div>
      {IS_DEMO&&<div style={{background:'#fffbea',borderBottom:'0.5px solid #f0d060',padding:'10px 20px',fontSize:12,color:'#7a6000',textAlign:'center'}}>⚡ {t.demoMode}</div>}
      <div style={{flex:1,padding:'24px 20px 40px'}}>
        <div className="card fade-up" style={{padding:'24px 20px'}}>
          {showForgot ? (
            <ForgotPasswordScreen onBack={()=>setShowForgot(false)} t={t}/>
          ) : (
            <>
              {!(mode==='login'&&step===2) && (
                <div style={{display:'flex',background:'var(--light)',borderRadius:10,padding:3,marginBottom:24}}>
                  {['login','signup'].map(m=>(
                    <button key={m} onClick={()=>{setMode(m);setStep(1);setErrors({name:'',email:'',password:''})}} style={{flex:1,padding:'9px 0',borderRadius:8,fontSize:13,fontWeight:500,background:mode===m?'#fff':'transparent',color:mode===m?'var(--dark)':'#888',border:mode===m?'0.5px solid rgba(0,0,0,0.08)':'none',transition:'all 0.15s'}}>
                      {m==='login'?t.signIn:t.createAccount}
                    </button>
                  ))}
                </div>
              )}

              {/* LOGIN step 1 */}
              {mode==='login'&&step===1&&(
                <form onSubmit={handleLoginStep1} style={{display:'flex',flexDirection:'column',gap:14}}>
                  <div>
                    <div className="input-label">{t.email}</div>
                    <input className="input-field" type="email" placeholder={t.emailPlaceholder} value={form.email} onChange={set('email')} onBlur={lowerEmail} maxLength={254} required style={{marginTop:6,borderColor:errors.email?'#e74c3c':undefined}}/>
                    {errors.email&&<div style={{fontSize:12,color:'#e74c3c',marginTop:4}}>⚠ {errors.email}</div>}
                  </div>
                  <div>
                    <div className="input-label">{t.password}</div>
                    <PasswordInput value={form.password} onChange={set('password')} placeholder={t.passwordPlaceholder} style={{borderColor:errors.password?'#e74c3c':undefined}}/>
                    {errors.password&&<div style={{fontSize:12,color:'#e74c3c',marginTop:4}}>⚠ {errors.password}</div>}
                  </div>
                  <button className="btn-primary" type="submit" style={{marginTop:6}} disabled={loading}>{loading?'…':t.signInBtn}</button>
                  <button type="button" onClick={()=>setShowForgot(true)} style={{fontSize:12,color:'var(--green)',background:'none',border:'none',cursor:'pointer',textAlign:'center'}}>{t.forgotPassword}</button>
                </form>
              )}

              {/* LOGIN step 2 */}
              {mode==='login'&&step===2&&(
                <Login2FAScreen phone={loginPhone} onVerify={async()=>{ setLoading(true); try{await signInStep2Complete()}catch(e){showToast(e.message)}finally{setLoading(false)} }} onBack={()=>{setStep(1);setForm(f=>({...f,password:''}))}} loading={loading} t={t}/>
              )}

              {/* SIGNUP step 1 */}
              {mode==='signup'&&step===1&&(
                <>
                  <div style={{display:'flex',gap:6,marginBottom:20}}>{[1,2].map(s=>(<div key={s} style={{flex:1,height:3,borderRadius:4,background:s<=step?'var(--green)':'var(--light)',transition:'background 0.3s'}}/>))}</div>
                  <form onSubmit={handleSignupStep1} style={{display:'flex',flexDirection:'column',gap:14}}>
                    <div>
                      <div className="input-label">{t.fullName}</div>
                      <input className="input-field" placeholder={t.namePlaceholder} value={form.name} onChange={set('name')} maxLength={50} required style={{marginTop:6,borderColor:errors.name?'#e74c3c':undefined}}/>
                      {errors.name&&<div style={{fontSize:12,color:'#e74c3c',marginTop:4}}>⚠ {errors.name}</div>}
                    </div>
                    <div><div className="input-label">{t.birthday}</div><BirthdayPicker onChange={setBirthday} lang={lang}/></div>
                    <div>
                      <div className="input-label">{t.email} {checkingEmail&&<span style={{color:'#aaa',fontSize:11}}>checking…</span>}</div>
                      <input className="input-field" type="email" placeholder={t.emailPlaceholder} value={form.email}
                        onChange={e=>{setForm(f=>({...f,email:e.target.value}));setErrors(er=>({...er,email:''}))}}
                        onBlur={()=>{lowerEmail();handleEmailBlur()}} maxLength={254} required
                        style={{marginTop:6,borderColor:errors.email?'#e74c3c':undefined}}/>
                      {errors.email&&<div style={{fontSize:12,color:'#e74c3c',marginTop:4}}>⚠ {errors.email}</div>}
                    </div>
                    <div>
                      <div className="input-label">{t.password}</div>
                      <PasswordInput value={form.password} onChange={set('password')} placeholder={t.passwordPlaceholder} style={{borderColor:form.password&&!pwValid?'#e74c3c':undefined}}/>
                      <PasswordRequirements password={form.password} t={t}/>
                    </div>
                    <button className="btn-primary" type="submit" style={{marginTop:6}} disabled={loading||!!errors.email}>{loading?'…':t.continue}</button>
                  </form>
                  <div style={{marginTop:16,background:'var(--light)',borderRadius:10,padding:'10px 14px',fontSize:12,color:'var(--green)'}}>🎁 {t.signupBonus}</div>
                </>
              )}

              {/* SIGNUP step 2 */}
              {mode==='signup'&&step===2&&(
                <>
                  <div style={{display:'flex',gap:6,marginBottom:20}}>{[1,2].map(s=>(<div key={s} style={{flex:1,height:3,borderRadius:4,background:s<=step?'var(--green)':'var(--light)',transition:'background 0.3s'}}/>))}</div>
                  <div style={{fontSize:15,fontWeight:500,marginBottom:4}}>{t.verifyNumber}</div>
                  <div style={{fontSize:13,color:'#888',marginBottom:16}}>{t.verifyDesc}</div>
                  <PhoneOTPStep phone={phone} setPhone={setPhone} country={country} setCountry={setCountry} onVerify={handlePhoneVerified} loading={loading} checkPhoneExists={checkPhoneExists} t={t}/>
                  <button onClick={()=>setStep(1)} type="button" style={{marginTop:14,fontSize:12,color:'#888',background:'none',border:'none',cursor:'pointer',textAlign:'center',width:'100%'}}>{t.back}</button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
