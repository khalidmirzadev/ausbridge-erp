'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { setSessionCookie } from '@/app/actions/authActions'
import { useRouter } from 'next/navigation'
import { HRService } from '@/lib/services/hr.service'

interface AuthContextType {
  user: User | null
  role: string | null
  loading: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const fetchOrCreateProfile = async (userId: string): Promise<string> => {
    try {
      // 1. Fetch user's profile via HRService (No raw query in UI)
      try {
        const profile = await HRService.getProfile(userId)
        return profile?.role || 'Admin'
      } catch (error: any) {
        // PGRST116 indicates no rows returned (profile does not exist)
        if (error.code === 'PGRST116') {
          console.log(`Profile not found for user ${userId}. Auto-creating profile via HRService...`)
          const newProfile = await HRService.createProfile(userId, 'Admin')
          return newProfile?.role || 'Admin'
        }
        
        console.error('Error querying profiles:', error.message || error)
        return 'Admin' // Fallback to Admin if other error
      }
    } catch (err: any) {
      console.error('Exception fetching profile:', err)
      return 'Admin' // Fallback to Admin if exception
    }
  }

  useEffect(() => {
    // 1. Check current session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user)
        const userRole = await fetchOrCreateProfile(session.user.id)
        setRole(userRole)
      } else {
        setUser(null)
        setRole(null)
      }
      setLoading(false)
    })

    // 2. Listen to authentication state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const currentUser = session?.user ?? null
      setUser(currentUser)

      if (currentUser) {
        const userRole = await fetchOrCreateProfile(currentUser.id)
        setRole(userRole)
      } else {
        setRole(null)
      }
      
      setLoading(false)

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        await setSessionCookie(session?.access_token || null)
      } else if (event === 'SIGNED_OUT') {
        await setSessionCookie(null)
        router.push('/login')
        router.refresh()
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [router])

  const logout = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ user, role, loading, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
