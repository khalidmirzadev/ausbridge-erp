export interface UserPermissions {
  academic: boolean
  hr: boolean
  finance: boolean
}

export interface UserProfileDetails {
  id: string
  fullName: string
  roleName: string
  permissions: UserPermissions
  status: 'active' | 'disabled'
  email: string
  created_at: string
}

/**
 * Parses the encoded role string from the profiles table.
 * Role format: `<RoleName>:<permissions>:<status>:<email>`
 */
export function parseRoleString(profile: any): UserProfileDetails {
  const defaultData: UserProfileDetails = {
    id: profile?.id || '',
    fullName: profile?.full_name || '',
    roleName: 'Staff',
    permissions: { academic: false, hr: false, finance: false },
    status: 'active',
    email: '',
    created_at: profile?.created_at || ''
  }

  const roleString = profile?.role
  if (!roleString) return defaultData

  if (roleString === 'Admin' || roleString === 'Owner') {
    return {
      ...defaultData,
      roleName: roleString,
      permissions: { academic: true, hr: true, finance: true }
    }
  }

  const parts = roleString.split(':')
  const roleName = parts[0] || 'Staff'
  const permString = parts[1] || ''
  const status = parts[2] === 'disabled' ? 'disabled' : 'active'
  const email = parts[3] || ''

  const perms = permString.split(',').map((p: string) => p.trim().toLowerCase())

  // Admin/Owner always has full permissions
  const isAllPerms = roleName.toLowerCase() === 'admin' || roleName.toLowerCase() === 'owner'

  return {
    id: profile.id,
    fullName: profile.full_name || '',
    roleName,
    permissions: {
      academic: isAllPerms || perms.includes('academic'),
      hr: isAllPerms || perms.includes('hr') || perms.includes('hr & payroll') || perms.includes('hr & payroll module'),
      finance: isAllPerms || perms.includes('finance')
    },
    status,
    email,
    created_at: profile.created_at
  }
}

/**
 * Serializes the role and permissions into a single string for storage.
 */
export function serializeRoleString(roleName: string, permissions: string[], status: string, email: string): string {
  const joinedPerms = permissions.join(',')
  return `${roleName}:${joinedPerms}:${status}:${email}`
}
