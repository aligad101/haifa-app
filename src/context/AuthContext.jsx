import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../supabase'

const AuthContext = createContext({})
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user,       setUser      ] = useState(null)
  const [profile,    setProfile   ] = useState(null)
  const [loading,    setLoading   ] = useState(true)
  // 2FA state — after password check, before full access
  const [pendingUser, setPendingUser] = useState(null) // user waiting for 2FA
  const [needs2FA,    setNeeds2FA  ] = useState(false)

  useEffect(() => {
    // Restore existing session — keeps user logged in until they sign out
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); fetchProfile(session.user.id) }
      else setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user); fetchProfile(session.user.id) }
      else { setUser(null); setProfile(null); setLoading(false) }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  // Real-time subscription — auto-refresh profile when points/tier change in DB
  useEffect(() => {
    if (!user?.id) return
    // Only works with real Supabase, not demo client
    if (typeof supabase.channel !== 'function') return

    let channel
    try {
      channel = supabase
        .channel(`profile-${user.id}`)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        }, (payload) => {
          if (payload.new) setProfile(payload.new)
        })
        .subscribe()
    } catch (e) { console.log('Realtime not available:', e) }

    return () => { if (channel) supabase.removeChannel(channel) }
  }, [user?.id])

  async function fetchProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('profiles').select('*').eq('id', userId).single()
      if (error || !data) {
        // Retry once after short delay (race condition after signup)
        setTimeout(async () => {
          const { data: d2 } = await supabase.from('profiles').select('*').eq('id', userId).single()
          if (d2) setProfile(d2)
          setLoading(false)
        }, 1000)
        return
      }
      // Set profile immediately so UI shows name/points right away
      setProfile(data)
      setLoading(false)
      // Update last_seen in background without blocking
      const today = new Date().toISOString().split('T')[0]
      if (data.last_seen !== today) {
        supabase.from('profiles').update({ last_seen: today }).eq('id', userId)
      }
      // Auto-refresh points via realtime is handled by subscription
    } catch (err) {
      console.error('fetchProfile:', err)
      setLoading(false)
    }
  }

  async function refreshProfile() {
    if (user?.id) await fetchProfile(user.id)
  }

  // ── CHECK EMAIL EXISTS (for inline validation during signup) ──
  async function checkEmailExists(email) {
    const { data } = await supabase
      .from('profiles').select('id').eq('email', email.toLowerCase()).maybeSingle()
    return !!data
  }

  // ── CHECK PHONE EXISTS ──
  async function checkPhoneExists(phone) {
    if (!phone) return false
    const { data } = await supabase
      .from('profiles').select('id').eq('phone', phone).maybeSingle()
    return !!data
  }

  // ── SIGN UP ──
  async function signUp(email, password, name, birthday, phone) {
    email = email.trim().toLowerCase() // always store lowercase, trimmed
    // Final duplicate checks
    const emailTaken = await checkEmailExists(email)
    if (emailTaken) throw new Error('EMAIL_EXISTS')

    if (phone) {
      const phoneTaken = await checkPhoneExists(phone)
      if (phoneTaken) throw new Error('PHONE_EXISTS')
    }

    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) {
      if (error.message.toLowerCase().includes('already') ||
          error.message.toLowerCase().includes('registered')) {
        throw new Error('EMAIL_EXISTS')
      }
      throw new Error(error.message)
    }
    if (!data || !data.user) throw new Error('Signup failed — please try again')

    const today = new Date().toISOString().split('T')[0]
    const { error: profileError } = await supabase.from('profiles').insert({
      id:            data.user.id,
      name,
      email,
      birthday,
      last_seen:     today,
      phone:         phone || null,
      points:        50,
      tier:          'free',
      role:          'customer',
      referral_code: Math.random().toString(36).substring(2,8).toUpperCase()
    })
    if (profileError) {
      await supabase.auth.signOut()
      if (profileError.message.includes('email')) throw new Error('EMAIL_EXISTS')
      if (profileError.message.includes('phone')) throw new Error('PHONE_EXISTS')
      throw new Error(profileError.message)
    }
    return data
  }

  // ── SIGN IN step 1: verify email+password, return phone for 2FA ──
  async function signInStep1(email, password) {
    if (!email || !password) throw new Error('Please enter both email and password')
    email = email.toLowerCase()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      if (error.message.toLowerCase().includes('invalid') ||
          error.message.toLowerCase().includes('credentials')) {
        throw new Error('Incorrect email or password. Please try again.')
      }
      throw new Error(error.message)
    }
    if (!data || !data.user) throw new Error('Login failed — please try again.')

    // Get the user's registered phone for 2FA
    const { data: profileData } = await supabase
      .from('profiles').select('phone').eq('id', data.user.id).single()

    // Sign out temporarily — user won't get full access until 2FA passes
    await supabase.auth.signOut()

    // Store pending user info for step 2
    setPendingUser({ email, password, phone: profileData?.phone || null })
    setNeeds2FA(true)

    return profileData?.phone || null
  }

  // ── SIGN IN step 2: 2FA verified, complete login ──
  async function signInStep2Complete() {
    if (!pendingUser) throw new Error('Session expired — please sign in again')
    // Re-authenticate now that 2FA is confirmed
    const { data, error } = await supabase.auth.signInWithPassword({
      email:    pendingUser.email,
      password: pendingUser.password
    })
    if (error) throw new Error(error.message)
    if (!data?.user) throw new Error('Login failed — please try again')
    setPendingUser(null)
    setNeeds2FA(false)
  }

  // ── SIGN OUT ──
  async function signOut() {
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
    setPendingUser(null)
    setNeeds2FA(false)
  }

  // ── UPDATE PROFILE ──
  async function updateProfile(updates) {
    if (!user?.id) return
    const { error } = await supabase.from('profiles').update(updates).eq('id', user.id)
    if (error) throw new Error(error.message)
    await fetchProfile(user.id)
  }

  return (
    <AuthContext.Provider value={{
      user, profile, loading,
      needs2FA, pendingUser,
      checkEmailExists, checkPhoneExists,
      signUp, signInStep1, signInStep2Complete,
      signOut, refreshProfile, updateProfile
    }}>
      {children}
    </AuthContext.Provider>
  )
}
