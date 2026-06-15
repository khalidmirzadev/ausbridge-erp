'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { parseRoleString, UserProfileDetails } from '@/lib/utils/permissions'
import {
  listUsersAction,
  createUserAction,
  editUserAction,
  toggleUserStatusAction,
  resetPasswordAction
} from '@/app/actions/userActions'
import styles from './users.module.css'

export default function UsersPage() {
  const { user: currentUser, role: currentUserRole, loading: authLoading } = useAuth()
  const [users, setUsers] = useState<UserProfileDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)

  // Current active user for edit or password reset
  const [selectedUser, setSelectedUser] = useState<UserProfileDetails | null>(null)

  // Form states
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [roleName, setRoleName] = useState('Admin')
  const [permissions, setPermissions] = useState({
    academic: true,
    hr: true,
    finance: true,
    expenses: true
  })
  const [actionPending, setActionPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Check if current user is owner or admin
  const loggedInParsed = parseRoleString({ role: currentUserRole })
  const isAuthorized = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin'

  const loadUsers = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await listUsersAction()
      if (res.success && res.users) {
        setUsers(res.users)
      } else {
        setError(res.error || 'Failed to load users list.')
      }
    } catch (err: any) {
      console.error(err)
      setError('An unexpected error occurred while fetching users.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isAuthorized) {
      loadUsers()
    }
  }, [isAuthorized])

  // Clear messages after 5 seconds
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [successMsg])

  if (authLoading) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Checking authorization...</span>
      </div>
    )
  }

  // Route guarding
  if (!isAuthorized) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center', minHeight: '350px' }}>
        <div className={styles.errorBanner} style={{ maxWidth: '450px', width: '100%' }}>
          <svg
            className={styles.errorIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <div className={styles.errorText}>
            <strong>Access Denied:</strong> You do not have permission to access the User Management dashboard. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  const openCreateModal = () => {
    setFullName('')
    setEmail('')
    setPassword('')
    setRoleName('Admin')
    setPermissions({ academic: true, hr: true, finance: true, expenses: true })
    setFormError(null)
    setShowCreateModal(true)
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setActionPending(true)

    // Validation
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setFormError('All fields (Full Name, Email, Password) are required.')
      setActionPending(false)
      return
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters long.')
      setActionPending(false)
      return
    }

    const permsArray: string[] = []
    if (roleName === 'Admin' || roleName === 'Owner') {
      permsArray.push('academic', 'hr', 'finance', 'expenses')
    } else if (roleName === 'HR') {
      permsArray.push('academic', 'hr')
    } else if (roleName === 'Manager') {
      permsArray.push('expenses')
    }

    try {
      const res = await createUserAction(
        email.trim(),
        password,
        fullName.trim(),
        roleName,
        permsArray
      )

      if (res.success) {
        setSuccessMsg(`User ${fullName} was successfully created.`)
        setShowCreateModal(false)
        loadUsers()
      } else {
        setFormError(res.error || 'Failed to create user.')
      }
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred.')
    } finally {
      setActionPending(false)
    }
  }

  const openEditModal = (user: UserProfileDetails) => {
    setSelectedUser(user)
    setFullName(user.fullName)
    setEmail(user.email)
    setRoleName(user.roleName)
    setPermissions({
      academic: user.permissions.academic,
      hr: user.permissions.hr,
      finance: user.permissions.finance,
      expenses: user.permissions.expenses
    })
    setFormError(null)
    setShowEditModal(true)
  }

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return
    setFormError(null)
    setActionPending(true)

    if (!fullName.trim()) {
      setFormError('Full Name is required.')
      setActionPending(false)
      return
    }

    const permsArray: string[] = []
    if (roleName === 'Admin' || roleName === 'Owner') {
      permsArray.push('academic', 'hr', 'finance', 'expenses')
    } else if (roleName === 'HR') {
      permsArray.push('academic', 'hr')
    } else if (roleName === 'Manager') {
      permsArray.push('expenses')
    }

    try {
      const res = await editUserAction(
        selectedUser.id,
        fullName.trim(),
        roleName,
        permsArray,
        selectedUser.status,
        selectedUser.email
      )

      if (res.success) {
        setSuccessMsg(`User details updated successfully.`)
        setShowEditModal(false)
        loadUsers()
      } else {
        setFormError(res.error || 'Failed to update user.')
      }
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred.')
    } finally {
      setActionPending(false)
    }
  }

  const openPasswordModal = (user: UserProfileDetails) => {
    setSelectedUser(user)
    setPassword('')
    setFormError(null)
    setShowPasswordModal(true)
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return
    setFormError(null)
    setActionPending(true)

    if (!password.trim() || password.length < 6) {
      setFormError('Password must be at least 6 characters.')
      setActionPending(false)
      return
    }

    try {
      const res = await resetPasswordAction(selectedUser.id, password)
      if (res.success) {
        setSuccessMsg(`Password for ${selectedUser.fullName} has been reset.`)
        setShowPasswordModal(false)
      } else {
        setFormError(res.error || 'Password reset failed.')
      }
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred.')
    } finally {
      setActionPending(false)
    }
  }

  const handleToggleStatus = async (user: UserProfileDetails) => {
    // Reconstruct the profile object role string
    const permsArray: string[] = []
    if (user.permissions.academic) permsArray.push('academic')
    if (user.permissions.hr) permsArray.push('hr')
    if (user.permissions.finance) permsArray.push('finance')

    const serializedRole = `${user.roleName}:${permsArray.join(',')}:${user.status}:${user.email}`
    const profileMock = {
      id: user.id,
      full_name: user.fullName,
      role: serializedRole,
      created_at: user.created_at
    }

    try {
      const res = await toggleUserStatusAction(user.id, user.email, profileMock)
      if (res.success) {
        setSuccessMsg(`User status successfully changed to ${res.newStatus}.`)
        loadUsers()
      } else {
        alert(res.error || 'Failed to toggle user status.')
      }
    } catch (err: any) {
      alert(err.message || 'An unexpected error occurred.')
    }
  }

  return (
    <div className={styles.container}>
      {/* Top Header Section */}
      <div className={styles.headerSection}>
        <div className={styles.titleContainer}>
          <h1 className={styles.pageTitle}>User Administration</h1>
          <p className={styles.pageSubtitle}>
            Manage staff credentials, allocate subsystem permissions, or toggle account activation.
          </p>
        </div>

        <button className={styles.btnPrimary} onClick={openCreateModal}>
          <svg
            style={{ width: '18px', height: '18px' }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>Create User</span>
        </button>
      </div>

      {/* Success Notification */}
      {successMsg && (
        <div style={{
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          color: '#34d399',
          padding: '0.75rem 1rem',
          borderRadius: '0.5rem',
          fontSize: '0.875rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <svg style={{ width: '16px', height: '16px', flexShrink: 0 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className={styles.errorBanner}>
          <svg className={styles.errorIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div className={styles.errorText}>{error}</div>
        </div>
      )}

      {/* Main Table Card */}
      <div className={styles.sectionCard}>
        {loading ? (
          <div className={styles.loaderWrapper}>
            <div className={styles.spinner} />
            <span className={styles.loaderText}>Querying school users and profiles...</span>
          </div>
        ) : users.length === 0 ? (
          <div className={styles.emptyState}>
            <svg style={{ width: '48px', height: '48px', color: '#475569' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <h3 style={{ color: '#ffffff', fontWeight: 600, fontSize: '1rem' }}>No Users Registered</h3>
            <p style={{ color: '#64748b', fontSize: '0.85rem' }}>Create a new staff user profile to manage system features.</p>
          </div>
        ) : (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>User Details</th>
                  <th>Role</th>
                  <th>Module Permissions</th>
                  <th>Account Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.userName}>{item.fullName || 'No Name'}</div>
                      <div className={styles.userEmail}>{item.email || 'No Email'}</div>
                    </td>
                    <td>
                      <span className={styles.badgeRole}>{item.roleName}</span>
                    </td>
                    <td>
                      {item.roleName === 'Owner' || item.roleName === 'Admin' ? (
                        <span className={styles.permTag} style={{ borderColor: 'rgba(59, 130, 246, 0.3)', color: '#60a5fa' }}>All Access</span>
                      ) : (
                        <div className={styles.permissionsList}>
                          {item.permissions.academic && <span className={styles.permTag}>Academic</span>}
                          {item.permissions.hr && <span className={styles.permTag}>HR & Payroll</span>}
                          {item.permissions.finance && <span className={styles.permTag}>Finance</span>}
                          {item.permissions.expenses && <span className={styles.permTag}>Expenses</span>}
                          {!item.permissions.academic && !item.permissions.hr && !item.permissions.finance && !item.permissions.expenses && (
                            <span className={styles.permTag} style={{ color: '#64748b', borderStyle: 'dashed' }}>None</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      {item.status === 'active' ? (
                        <span className={styles.badgeActive}>Active</span>
                      ) : (
                        <span className={styles.badgeDisabled}>Disabled</span>
                      )}
                    </td>
                    <td>
                      <div className={styles.actionCell}>
                        <button
                          className={styles.btnAction}
                          onClick={() => openEditModal(item)}
                          title="Edit user details and permissions"
                        >
                          Edit
                        </button>
                        <button
                          className={styles.btnAction}
                          onClick={() => openPasswordModal(item)}
                          title="Reset User Password"
                        >
                          Password
                        </button>
                        {item.id !== currentUser?.id ? (
                          item.status === 'active' ? (
                            <button
                              className={styles.btnActionDanger}
                              onClick={() => handleToggleStatus(item)}
                              title="Disable user access"
                            >
                              Disable
                            </button>
                          ) : (
                            <button
                              className={styles.btnActionSuccess}
                              onClick={() => handleToggleStatus(item)}
                              title="Enable user access"
                            >
                              Enable
                            </button>
                          )
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#475569', display: 'flex', alignItems: 'center', paddingLeft: '0.5rem' }}>Self</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Create Staff User</h3>
              <button className={styles.btnClose} onClick={() => setShowCreateModal(false)}>
                <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className={styles.modalBody}>
                {formError && (
                  <div className={styles.errorBanner}>
                    <svg className={styles.errorIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <div className={styles.errorText}>{formError}</div>
                  </div>
                )}

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Full Name</label>
                  <input
                    type="text"
                    required
                    className={styles.input}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter staff full name"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Email Address</label>
                  <input
                    type="email"
                    required
                    className={styles.input}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@ausbridge.com"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Password</label>
                  <input
                    type="password"
                    required
                    className={styles.input}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>System Role</label>
                  <select
                    className={styles.input}
                    value={roleName}
                    onChange={(e) => {
                      const selectedRole = e.target.value
                      setRoleName(selectedRole)
                      if (selectedRole === 'Admin' || selectedRole === 'Owner') {
                        setPermissions({ academic: true, hr: true, finance: true, expenses: true })
                      } else if (selectedRole === 'HR') {
                        setPermissions({ academic: true, hr: true, finance: false, expenses: false })
                      } else if (selectedRole === 'Manager') {
                        setPermissions({ academic: false, hr: false, finance: false, expenses: true })
                      }
                    }}
                  >
                    <option value="Admin">Admin</option>
                    <option value="HR">HR</option>
                    <option value="Manager">Manager</option>
                    {roleName === 'Owner' && <option value="Owner">Owner</option>}
                    {roleName === 'Staff' && <option value="Staff">Staff</option>}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Allocated Module Access</label>
                  <div className={styles.checkboxContainer} style={{ opacity: 0.85 }}>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'HR'}
                        readOnly
                        disabled
                      />
                      <span>Academic Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'HR'}
                        readOnly
                        disabled
                      />
                      <span>HR & Payroll Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner'}
                        readOnly
                        disabled
                      />
                      <span>Finance Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'Manager'}
                        readOnly
                        disabled
                      />
                      <span>Expenses Module</span>
                    </label>
                  </div>
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={actionPending}>
                  {actionPending ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {showEditModal && selectedUser && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Edit Staff Member</h3>
              <button className={styles.btnClose} onClick={() => setShowEditModal(false)}>
                <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleEditUser}>
              <div className={styles.modalBody}>
                {formError && (
                  <div className={styles.errorBanner}>
                    <svg className={styles.errorIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <div className={styles.errorText}>{formError}</div>
                  </div>
                )}

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Email Address</label>
                  <input
                    type="text"
                    disabled
                    className={styles.input}
                    value={email}
                    style={{ opacity: 0.6, cursor: 'not-allowed' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Emails are locked in Auth and cannot be modified.</span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Full Name</label>
                  <input
                    type="text"
                    required
                    className={styles.input}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>System Role</label>
                  <select
                    className={styles.input}
                    value={roleName}
                    disabled={selectedUser.id === currentUser?.id}
                    style={selectedUser.id === currentUser?.id ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                    onChange={(e) => {
                      const selectedRole = e.target.value
                      setRoleName(selectedRole)
                      if (selectedRole === 'Admin' || selectedRole === 'Owner') {
                        setPermissions({ academic: true, hr: true, finance: true, expenses: true })
                      } else if (selectedRole === 'HR') {
                        setPermissions({ academic: true, hr: true, finance: false, expenses: false })
                      } else if (selectedRole === 'Manager') {
                        setPermissions({ academic: false, hr: false, finance: false, expenses: true })
                      }
                    }}
                  >
                    <option value="Admin">Admin</option>
                    <option value="HR">HR</option>
                    <option value="Manager">Manager</option>
                    {roleName === 'Owner' && <option value="Owner">Owner</option>}
                    {roleName === 'Staff' && <option value="Staff">Staff</option>}
                  </select>
                  {selectedUser.id === currentUser?.id && (
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>You cannot change your own admin/owner role status.</span>
                  )}
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Allocated Module Access</label>
                  <div className={styles.checkboxContainer} style={{ opacity: 0.85 }}>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'HR'}
                        readOnly
                        disabled
                      />
                      <span>Academic Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'HR'}
                        readOnly
                        disabled
                      />
                      <span>HR & Payroll Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner'}
                        readOnly
                        disabled
                      />
                      <span>Finance Module</span>
                    </label>
                    <label className={styles.checkboxLabel} style={{ cursor: 'default' }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={roleName === 'Admin' || roleName === 'Owner' || roleName === 'Manager'}
                        readOnly
                        disabled
                      />
                      <span>Expenses Module</span>
                    </label>
                  </div>
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setShowEditModal(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={actionPending}>
                  {actionPending ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {showPasswordModal && selectedUser && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Reset User Password</h3>
              <button className={styles.btnClose} onClick={() => setShowPasswordModal(false)}>
                <svg style={{ width: '18px', height: '18px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleResetPassword}>
              <div className={styles.modalBody}>
                {formError && (
                  <div className={styles.errorBanner}>
                    <svg className={styles.errorIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <div className={styles.errorText}>{formError}</div>
                  </div>
                )}

                <div style={{ fontSize: '0.875rem', color: '#cbd5e1', lineHeight: '1.5' }}>
                  You are resetting the password for <strong>{selectedUser.fullName}</strong> ({selectedUser.email}). Please enter a new password below.
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>New Password</label>
                  <input
                    type="password"
                    required
                    className={styles.input}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setShowPasswordModal(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={actionPending}>
                  {actionPending ? 'Resetting...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
