import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { useAuth } from './AuthContext'

const NotificationContext = createContext({})
export const useNotifications = () => useContext(NotificationContext)

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount,   setUnreadCount  ] = useState(0)
  const channelRef = useRef(null)

  useEffect(() => {
    if (!user?.id) return
    fetchNotifications()
    subscribeToNotifications()
    return () => { if (channelRef.current) supabase.removeChannel(channelRef.current) }
  }, [user?.id])

  async function fetchNotifications() {
    try {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50)
      setNotifications(data || [])
      setUnreadCount((data || []).filter(n => !n.read_at).length)
    } catch {}
  }

  function subscribeToNotifications() {
    if (typeof supabase.channel !== 'function') return
    channelRef.current = supabase
      .channel(`notifications-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${user.id}`
      }, payload => {
        const notif = payload.new
        setNotifications(prev => [notif, ...prev])
        setUnreadCount(c => c + 1)
        // Show in-app toast-style notification
        showInAppNotification(notif)
      })
      .subscribe()
  }

  function showInAppNotification(notif) {
    // Dispatch custom event for UI to pick up
    window.dispatchEvent(new CustomEvent('haifa-notification', { detail: notif }))
  }

  async function markAllRead() {
    try {
      await supabase.from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', user.id).is('read_at', null)
      setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() })))
      setUnreadCount(0)
    } catch {}
  }

  async function markRead(id) {
    try {
      await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      setUnreadCount(c => Math.max(0, c - 1))
    } catch {}
  }

  // Helper to send notification to a user
  async function sendNotification(userId, title, body, type = 'info', data = {}) {
    try {
      await supabase.from('notifications').insert({ user_id: userId, title, body, type, data })
    } catch {}
  }

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAllRead, markRead, sendNotification, fetchNotifications }}>
      {children}
    </NotificationContext.Provider>
  )
}
