'use server'

import { createClient } from '@supabase/supabase-js'
import { serializeRoleString, parseRoleString, UserProfileDetails } from '@/lib/utils/permissions'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || supabaseAnonKey

// Create an admin client on the server side
const getAdminClient = () => {
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  })
}

// Check if we actually have service role capabilities (by verifying the key isn't the same as anon)
const isServiceKeyValid = () => {
  return supabaseServiceKey !== supabaseAnonKey
}

/**
 * Creates a new user in Supabase Auth and inserts their profile.
 */
export async function createUserAction(
  email: string,
  password: string,
  fullName: string,
  roleName: string,
  permissions: string[]
) {
  try {
    const adminClient = getAdminClient()
    let userId: string

    // 1. Create the user in Auth
    if (isServiceKeyValid()) {
      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName }
      })
      if (error) throw new Error(error.message)
      userId = data.user.id
    } else {
      // Fallback: standard client-side signup
      const { data, error } = await adminClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      })
      if (error) throw new Error(error.message)
      if (!data.user) throw new Error('User sign up failed to return user data.')
      userId = data.user.id
    }

    // 2. Create the profile record in profiles
    const roleString = serializeRoleString(roleName, permissions, 'active', email)
    const { error: profileError } = await adminClient
      .from('profiles')
      .insert({
        id: userId,
        full_name: fullName,
        role: roleString
      })

    if (profileError) {
      throw new Error(`Auth user created (${userId}) but failed to create profile: ${profileError.message}`)
    }

    return { success: true, userId }
  } catch (err: any) {
    console.error('createUserAction Error:', err)
    return { success: false, error: err.message || 'Failed to create user' }
  }
}

/**
 * Updates a user's name, role, permissions, and status in profiles.
 */
export async function editUserAction(
  userId: string,
  fullName: string,
  roleName: string,
  permissions: string[],
  status: 'active' | 'disabled',
  email: string
) {
  try {
    const adminClient = getAdminClient()
    const roleString = serializeRoleString(roleName, permissions, status, email)

    // 1. Update the profile
    const { error: profileError } = await adminClient
      .from('profiles')
      .update({
        full_name: fullName,
        role: roleString
      })
      .eq('id', userId)

    if (profileError) throw new Error(profileError.message)

    // 2. If service role key is valid, also update the Auth user's display name
    if (isServiceKeyValid()) {
      await adminClient.auth.admin.updateUserById(userId, {
        user_metadata: { full_name: fullName }
      })
    }

    return { success: true }
  } catch (err: any) {
    console.error('editUserAction Error:', err)
    return { success: false, error: err.message || 'Failed to update user' }
  }
}

/**
 * Disables or enables a user.
 */
export async function toggleUserStatusAction(userId: string, email: string, currentProfile: any) {
  try {
    const parsed = parseRoleString(currentProfile)
    const newStatus = parsed.status === 'active' ? 'disabled' : 'active'
    
    // Get permissions list as string array
    const permissionsList: string[] = []
    if (parsed.permissions.academic) permissionsList.push('academic')
    if (parsed.permissions.hr) permissionsList.push('hr')
    if (parsed.permissions.finance) permissionsList.push('finance')

    const roleString = serializeRoleString(parsed.roleName, permissionsList, newStatus, email)

    const adminClient = getAdminClient()
    const { error } = await adminClient
      .from('profiles')
      .update({ role: roleString })
      .eq('id', userId)

    if (error) throw new Error(error.message)

    return { success: true, newStatus }
  } catch (err: any) {
    console.error('toggleUserStatusAction Error:', err)
    return { success: false, error: err.message || 'Failed to toggle status' }
  }
}

/**
 * Resets a user's password in Supabase Auth.
 */
export async function resetPasswordAction(userId: string, newPassword: string) {
  try {
    const adminClient = getAdminClient()

    if (!isServiceKeyValid()) {
      throw new Error(
        'Password reset failed: Supabase service_role key is not configured. Owner cannot force-change another user\'s password without server admin key.'
      )
    }

    const { error } = await adminClient.auth.admin.updateUserById(userId, {
      password: newPassword
    })

    if (error) throw new Error(error.message)

    return { success: true }
  } catch (err: any) {
    console.error('resetPasswordAction Error:', err)
    return { success: false, error: err.message || 'Failed to reset password' }
  }
}

/**
 * Lists all user profiles.
 */
export async function listUsersAction() {
  try {
    const adminClient = getAdminClient()
    const { data, error } = await adminClient
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)

    const users = (data || []).map(p => parseRoleString(p))
    return { success: true, users }
  } catch (err: any) {
    console.error('listUsersAction Error:', err)
    return { success: false, error: err.message || 'Failed to retrieve users list' }
  }
}
