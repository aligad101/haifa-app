import { createClient } from '@supabase/supabase-js'

// Replace these with your actual Supabase project values
// Get them from: https://supabase.com -> your project -> Settings -> API
const SUPABASE_URL = 'https://txrgorsuavumjmysgyvj.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR4cmdvcnN1YXZ1bWpteXNneXZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2NzYwMjMsImV4cCI6MjA5MzI1MjAyM30.QUZFnT5A_9tit9Ew92Y_6rEadAT3PrmavM5orvuoAWc'

const IS_DEMO = SUPABASE_URL.includes('YOUR_PROJECT_ID')

// ── Demo mode: fake Supabase client ──────────────────────────
// Works fully in-memory so you can test without a real backend.
// When you add real Supabase keys above, demo mode turns off automatically.

let demoUser   = null
let demoProfiles = {}
let demoTxns   = []

function makeDemoClient() {
  const auth = {
    getSession: async () => ({ data: { session: demoUser ? { user: demoUser } : null } }),
    onAuthStateChange: (cb) => {
      window.__demoAuthCb = cb
      return { data: { subscription: { unsubscribe: () => {} } } }
    },
    signUp: async ({ email, password }) => {
      // Check if email already exists in auth
      const existing = Object.values(demoProfiles).find(p => p.email === email)
      if (existing) return { data: null, error: { message: 'User already registered' } }
      const user = { id: 'demo-' + Math.random().toString(36).slice(2), email }
      window.__demoPwd = window.__demoPwd || {}
      window.__demoPwd[email] = password
      demoUser = user
      setTimeout(() => window.__demoAuthCb?.('SIGNED_IN', { user }), 50)
      return { data: { user }, error: null }
    },
    signInWithPassword: async ({ email, password }) => {
      // Find account by email
      const profile = Object.values(demoProfiles).find(p => p.email === email)
      if (!profile) {
        return { data: null, error: { message: 'No account found — please sign up first' } }
      }
      // Check password matches what was used at signup
      if (profile._password && profile._password !== password) {
        return { data: null, error: { message: 'Invalid login credentials' } }
      }
      // Success — set user and fire auth callback
      const user = { id: profile.id, email }
      demoUser = user
      setTimeout(() => window.__demoAuthCb?.('SIGNED_IN', { user }), 50)
      return { data: { user }, error: null }
    },
    signOut: async () => {
      demoUser = null
      setTimeout(() => window.__demoAuthCb?.('SIGNED_OUT', null), 50)
      return { error: null }
    }
  }

  function makeTable(tableName) {
    const store = () => tableName === 'profiles' ? demoProfiles : demoTxns
    return {
      select: (cols, opts) => ({
        eq: (col, val) => ({
          single: async () => {
            if (tableName === 'profiles') {
              const row = demoProfiles[val] || Object.values(demoProfiles).find(p => p[col] === val)
              return { data: row || null, error: row ? null : { message: 'not found' } }
            }
            return { data: null, error: null }
          },
          maybeSingle: async () => {
            if (tableName === 'profiles') {
              const row = demoProfiles[val] || Object.values(demoProfiles).find(p => String(p[col]) === String(val))
              return { data: row || null, error: null }
            }
            return { data: null, error: null }
          },
          order: (c, o) => ({ limit: (n) => ({ data: demoTxns.filter(t => t[col] === val).slice(0, n), error: null }) }),
          neq: () => ({ count: Object.keys(demoProfiles).length, error: null }),
        }),
        order: (col, opts) => ({
          limit: async (n) => ({
            data: demoTxns.slice(-n).reverse().map(t => ({
              ...t,
              profiles: demoProfiles[t.user_id] ? { name: demoProfiles[t.user_id].name } : null
            })),
            error: null
          })
        }),
        neq: () => ({ count: Object.keys(demoProfiles).length, error: null }),
      }),
      insert: async (row) => {
        if (tableName === 'profiles') {
          // Store password from signup for later verification
          const pwd = window.__demoPwd?.[row.email]
          demoProfiles[row.id] = { ...row, _password: pwd, created_at: new Date().toISOString() }
        } else {
          const rows = Array.isArray(row) ? row : [row]
          rows.forEach(r => demoTxns.push({ ...r, id: Date.now() + Math.random(), created_at: new Date().toISOString() }))
        }
        return { error: null }
      },
      update: (updates) => ({
        eq: async (col, val) => {
          if (tableName === 'profiles') {
            const key = Object.keys(demoProfiles).find(k => demoProfiles[k][col] === val)
            if (key) demoProfiles[key] = { ...demoProfiles[key], ...updates }
          }
          return { error: null }
        }
      }),
      from: tableName
    }
  }

  return {
    auth,
    from: (table) => makeTable(table)
  }
}

export const supabase = IS_DEMO ? makeDemoClient() : createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
export { IS_DEMO }
