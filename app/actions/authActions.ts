'use server'

import { cookies } from 'next/headers'

/**
 * Sets or deletes the HttpOnly authentication session cookie.
 * @param token The Supabase access token, or null to clear the session.
 */
export async function setSessionCookie(token: string | null) {
  const cookieStore = await cookies()
  if (token) {
    cookieStore.set('ausbridge-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    })
  } else {
    cookieStore.delete('ausbridge-token')
  }
}
