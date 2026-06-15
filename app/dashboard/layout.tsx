'use client'

import React, { useEffect } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import styles from './dashboard.module.css'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { parseRoleString, getFirstPermittedModule } from '@/lib/utils/permissions'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, role, loading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  const parsed = parseRoleString({ role })
  const isOwner = parsed.roleName === 'Owner' || parsed.roleName === 'Admin'

  // Centralized route guard to prevent unauthorized navigation
  useEffect(() => {
    if (loading || !user) return

    let hasAccess = false
    if (isOwner) {
      hasAccess = true
    } else if (pathname === '/dashboard/academic') {
      hasAccess = parsed.permissions.academic
    } else if (pathname === '/dashboard/hr') {
      hasAccess = parsed.permissions.hr
    } else if (pathname === '/dashboard/expenses') {
      hasAccess = parsed.permissions.expenses
    } else if (pathname === '/dashboard/finance' || pathname === '/dashboard/users') {
      hasAccess = false // Admin-only
    } else if (pathname === '/dashboard') {
      hasAccess = false // Admin-only
    } else {
      hasAccess = true // Allow default / dashboard subpaths if any
    }

    if (!hasAccess) {
      const dest = getFirstPermittedModule(parsed.roleName, parsed.permissions)
      if (dest !== pathname) {
        router.push(dest)
      }
    }
  }, [user, role, loading, pathname, isOwner, parsed, router])

  if (loading) {
    return (
      <div className={styles.layout} style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className={styles.spinner} style={{ width: '40px', height: '40px', borderWidth: '3px' }} />
      </div>
    )
  }

  // Fallback if user session is not loaded (route protection handles redirection)
  if (!user) {
    return null
  }

  const userEmail = user.email || 'Admin User'
  const userInitials = userEmail.substring(0, 2).toUpperCase()

  return (
    <div className={styles.layout}>
      {/* Sidebar Navigation */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarBrand}>
          <div className={styles.sidebarLogo}>
            <svg
              className={styles.logoIcon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M12 14l9-5-9-5-9 5 9 5z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
              />
            </svg>
          </div>
          <span className={styles.brandName}>AUSBRIDGE ERP</span>
        </div>

        <ul className={styles.sidebarMenu}>
          {/* Overview Dashboard - Admin Only */}
          {isOwner && (
            <li>
              <Link
                href="/dashboard"
                className={`${styles.menuItem} ${pathname === '/dashboard' ? styles.menuItemActive : ''}`}
              >
                <svg
                  className={styles.menuItemIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z"
                  />
                </svg>
                <span>Overview</span>
              </Link>
            </li>
          )}

          {/* Academics Module */}
          {(isOwner || parsed.permissions.academic) && (
            <li>
              <Link
                href="/dashboard/academic"
                className={`${styles.menuItem} ${pathname === '/dashboard/academic' ? styles.menuItemActive : ''}`}
              >
                <svg
                  className={styles.menuItemIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 14l9-5-9-5-9 5 9 5z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 22V12h6v10M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                </svg>
                <span>Academics</span>
              </Link>
            </li>
          )}

          {/* Finances Module - Admin Only */}
          {isOwner && (
            <li>
              <Link
                href="/dashboard/finance"
                className={`${styles.menuItem} ${pathname === '/dashboard/finance' ? styles.menuItemActive : ''}`}
              >
                <svg
                  className={styles.menuItemIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>Finances</span>
              </Link>
            </li>
          )}

          {/* Expenses Module */}
          {(isOwner || parsed.permissions.expenses) && (
            <li>
              <Link
                href="/dashboard/expenses"
                className={`${styles.menuItem} ${pathname === '/dashboard/expenses' ? styles.menuItemActive : ''}`}
              >
                <svg
                  className={styles.menuItemIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
                <span>Expenses</span>
              </Link>
            </li>
          )}

          {/* HR & Payroll Module */}
          {(isOwner || parsed.permissions.hr) && (
            <li>
              <Link
                href="/dashboard/hr"
                className={`${styles.menuItem} ${pathname === '/dashboard/hr' ? styles.menuItemActive : ''}`}
              >
                <svg
                  className={styles.menuItemIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <span>HR & Payroll</span>
              </Link>
            </li>
          )}

          {/* Administration Section */}
          {isOwner && (
            <>
              <li className={styles.menuHeader}>Administration</li>
              <li>
                <Link
                  href="/dashboard/users"
                  className={`${styles.menuItem} ${pathname === '/dashboard/users' ? styles.menuItemActive : ''}`}
                >
                  <svg
                    className={styles.menuItemIcon}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                  <span>Users</span>
                </Link>
              </li>
            </>
          )}
        </ul>

        <div className={styles.sidebarFooter}>
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>{userInitials}</div>
            <div className={styles.userDetails}>
              <span className={styles.userName}>{userEmail.split('@')[0]}</span>
              <span className={styles.userRole}>{parsed.roleName}</span>
            </div>
          </div>
          <button className={styles.logoutBtn} onClick={logout}>
            <svg
              style={{ width: '16px', height: '16px' }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.main}>
        <header className={styles.header}>
          <span className={styles.headerTitle}>AUSBRIDGE INTERNATIONAL ERP</span>
          <div className={styles.systemStatus}>
            <span className={styles.statusDot} />
            <span>Secure Session Active</span>
          </div>
        </header>

        <div className={styles.content}>{children}</div>
      </main>
    </div>
  )
}
