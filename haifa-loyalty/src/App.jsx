import { useState, useCallback, useEffect } from 'react'
import './index.css'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { LangProvider } from './context/LangContext'
import { NotificationProvider } from './context/NotificationContext'
import AuthPage    from './pages/AuthPage'
import HomePage    from './pages/HomePage'
import ScanPage    from './pages/ScanPage'
import AccountPage from './pages/AccountPage'
import AdminPage   from './pages/AdminPage'
import OrderPage   from './pages/OrderPage'
import BottomNav   from './components/BottomNav'

function AppInner() {
  const { user, profile, loading, needs2FA } = useAuth()
  const [tab,    setTab   ] = useState('order')
  const [tabKey, setTabKey] = useState(0)

  const handleTabChange = useCallback((newTab) => {
    setTab(newTab)
    setTabKey(k => k + 1)
  }, [])

  // Timeout safety — don't get stuck loading forever
  const [loadTimeout, setLoadTimeout] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLoadTimeout(true), 4000)
    return () => clearTimeout(t)
  }, [])

  if ((loading || (user && !profile && !needs2FA)) && !loadTimeout) return (
    <div style={{ height:'100dvh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
      <div style={{ fontFamily:'var(--font-display)', fontSize:32, color:'var(--dark)' }}>Haifa</div>
      <div style={{ display:'flex', gap:6, marginTop:8 }}>
        {[0,1,2].map(i=>(
          <div key={i} style={{ width:8, height:8, borderRadius:'50%', background:'var(--green)', animation:`bounce 0.8s ${i*0.15}s infinite alternate` }}/>
        ))}
      </div>
      <style>{`@keyframes bounce { from{transform:translateY(0)}to{transform:translateY(-8px)} }`}</style>
    </div>
  )

  if (!user || needs2FA) return <AuthPage />

  if (profile?.role === 'admin') return (
    <div className="app-shell"><AdminPage /></div>
  )

  return (
    <div className="app-shell">
      {tab === 'home'    && <HomePage    key={`home-${tabKey}`}    />}
      {tab === 'scan'    && <ScanPage    key={`scan-${tabKey}`}    />}
      {tab === 'order'   && <OrderPage   key={`order-${tabKey}`}  />}
      {tab === 'account' && <AccountPage key={`account-${tabKey}`}/>}
      <BottomNav active={tab} onChange={handleTabChange} />
    </div>
  )
}

export default function App() {
  return (
    <LangProvider>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
          <AppInner />
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </LangProvider>
  )
}
