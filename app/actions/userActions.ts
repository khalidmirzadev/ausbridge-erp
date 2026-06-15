'use server'

import { createClient } from '@supabase/supabase-js'
import { serializeRoleString, parseRoleString, UserProfileDetails } from '@/lib/utils/permissions'
import { cookies } from 'next/headers'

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

/**
 * Validates the caller's session token and verifies they have Admin or Owner privileges.
 */
async function assertAdmin() {
  const cookieStore = await cookies()
  const token = cookieStore.get('ausbridge-token')?.value
  if (!token) {
    throw new Error('Unauthorized: No session token found')
  }

  const adminClient = getAdminClient()
  const { data: { user }, error: authError } = await adminClient.auth.getUser(token)
  if (authError || !user) {
    throw new Error('Unauthorized: Invalid session token')
  }

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (profileError || !profile) {
    throw new Error('Unauthorized: Profile not found')
  }

  const parsed = parseRoleString(profile)
  if (parsed.status === 'disabled') {
    throw new Error('Unauthorized: Account is disabled')
  }

  if (parsed.roleName !== 'Admin' && parsed.roleName !== 'Owner') {
    throw new Error('Unauthorized: Admin privilege required')
  }

  return { user, profile, parsed }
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
    await assertAdmin()
    const adminClient = getAdminClient()
    let userId: string

    // 1. Create the user in Auth
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName }
    })
    if (error) throw new Error(error.message)
    if (!data?.user) throw new Error('Failed to create Auth user.')
    userId = data.user.id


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
    await assertAdmin()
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

    // 2. Update the Auth user's display name
    const { error: authError } = await adminClient.auth.admin.updateUserById(userId, {
      user_metadata: { full_name: fullName }
    })
    if (authError) throw new Error(authError.message)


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
    await assertAdmin()
    const parsed = parseRoleString(currentProfile)
    const newStatus = parsed.status === 'active' ? 'disabled' : 'active'
    
    // Get permissions list as string array
    const permissionsList: string[] = []
    if (parsed.permissions.academic) permissionsList.push('academic')
    if (parsed.permissions.hr) permissionsList.push('hr')
    if (parsed.permissions.finance) permissionsList.push('finance')
    if (parsed.permissions.expenses) permissionsList.push('expenses')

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
    await assertAdmin()
    const adminClient = getAdminClient()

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
    await assertAdmin()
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

