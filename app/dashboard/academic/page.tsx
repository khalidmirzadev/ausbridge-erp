'use client'

import React, { useState, useEffect } from 'react'
import { AcademicService, Student, StudentFeePayment } from '@/lib/services/academic.service'
import styles from './academic.module.css'
import { formatCurrency } from '@/lib/utils/currency'
import { useAuth } from '@/app/providers/AuthProvider'
import { parseRoleString } from '@/lib/utils/permissions'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const YEARS = [2025, 2026, 2027, 2028]

export default function AcademicPage() {
  const { role: currentUserRole, loading: authLoading } = useAuth()
  const loggedInParsed = parseRoleString({ role: currentUserRole })
  const hasAccess = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin' || loggedInParsed.permissions.academic

  const [activeTab, setActiveTab] = useState<'students' | 'fees'>('students')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Data lists
  const [students, setStudents] = useState<Student[]>([])
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'graduated' | 'transferred' | 'withdrawn' | 'all'>('active')
  const [selectedStudentPayments, setSelectedStudentPayments] = useState<StudentFeePayment[]>([])

  // Student Form State
  const [studentForm, setStudentForm] = useState({
    admissionNo: '',
    fullName: '',
    fatherName: '',
    phone: '',
    className: '',
    monthlyFee: '',
    discount: '',
    status: 'active'
  })
  const [editMode, setEditMode] = useState(false)
  const [editStudentId, setEditStudentId] = useState<string | null>(null)

  // Fee Form State
  const [feeForm, setFeeForm] = useState({
    studentId: '',
    month: 'June',
    year: '2026',
    amount: '',
    receiptUrl: ''
  })

  // Load Initial Data
  const loadInitialData = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await AcademicService.getStudents()
      setStudents(data)
      
      // Default reporting month setup
      const now = new Date()
      const currentMonthName = MONTHS[now.getMonth()]
      const currentYear = now.getFullYear()
      setFeeForm(prev => ({
        ...prev,
        month: MONTHS.includes(currentMonthName) ? currentMonthName : 'June',
        year: YEARS.includes(currentYear) ? String(currentYear) : '2026'
      }))
    } catch (err: any) {
      console.error('Failed to load academic data:', err)
      setError(err?.message || 'Failed to retrieve records from the database.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hasAccess) {
      loadInitialData()
    }
  }, [hasAccess])

  // Auto-clear success message
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null)
      }, 4000)
      return () => clearTimeout(timer)
    }
  }, [successMessage])

  // Refetch student registry
  const refreshStudentsList = async () => {
    try {
      const data = await AcademicService.getStudents()
      setStudents(data)
    } catch (err: any) {
      console.error('Failed to reload student list:', err)
      setError('Roster list refresh failed.')
    }
  }

  // Pre-fill amount when student is selected in Fee Form
  useEffect(() => {
    if (feeForm.studentId) {
      const student = students.find(s => s.id === feeForm.studentId)
      if (student) {
        // Calculate net expected fee: monthly_fee - discount
        const netFee = Math.max(0, (student.monthly_fee || 0) - (student.discount || 0))
        setFeeForm(prev => ({
          ...prev,
          amount: String(netFee)
        }))
        
        // Fetch historical payments for selected student
        AcademicService.getStudentFeePayments(student.id)
          .then(payments => setSelectedStudentPayments(payments))
          .catch(err => console.error('Failed to retrieve payments history:', err))
      }
    } else {
      setSelectedStudentPayments([])
    }
  }, [feeForm.studentId, students])

  if (authLoading) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Checking authorization...</span>
      </div>
    )
  }

  if (!hasAccess) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center', minHeight: '350px' }}>
        <div className={styles.errorBanner} style={{ maxWidth: '450px', width: '100%', marginBottom: 0 }}>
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
            <strong>Access Denied:</strong> You do not have permission to access the Academic module. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  // Handles Student Create / Update Submit
  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!studentForm.fullName.trim() || !studentForm.admissionNo.trim()) {
      setError('Full Name and Admission Number are required fields.')
      return
    }

    try {
      setError(null)
      const inputData = {
        admission_no: studentForm.admissionNo,
        full_name: studentForm.fullName,
        father_name: studentForm.fatherName || null,
        phone: studentForm.phone || null,
        class_name: studentForm.className || null,
        monthly_fee: studentForm.monthlyFee ? Number(studentForm.monthlyFee) : 0,
        discount: studentForm.discount ? Number(studentForm.discount) : 0,
        status: studentForm.status
      }

      if (editMode && editStudentId) {
        await AcademicService.updateStudent(editStudentId, inputData)
        setSuccessMessage('Student record updated successfully!')
      } else {
        await AcademicService.createStudent(inputData)
        setSuccessMessage('New student profile enrolled successfully!')
      }

      // Reset Form
      setStudentForm({
        admissionNo: '',
        fullName: '',
        fatherName: '',
        phone: '',
        className: '',
        monthlyFee: '',
        discount: '',
        status: 'active'
      })
      setEditMode(false)
      setEditStudentId(null)
      await refreshStudentsList()
    } catch (err: any) {
      console.error('Error submitting student form:', err)
      setError(err?.message || 'Failed to save student profile.')
    }
  }

  // Pre-fill inputs for editing
  const handleStartEdit = (student: Student) => {
    setStudentForm({
      admissionNo: student.admission_no || '',
      fullName: student.full_name || '',
      fatherName: student.father_name || '',
      phone: student.phone || '',
      className: student.class_name || '',
      monthlyFee: student.monthly_fee ? String(student.monthly_fee) : '',
      discount: student.discount ? String(student.discount) : '',
      status: student.status || 'active'
    })
    setEditMode(true)
    setEditStudentId(student.id)
    setError(null)
  }

  const handleCancelEdit = () => {
    setStudentForm({
      admissionNo: '',
      fullName: '',
      fatherName: '',
      phone: '',
      className: '',
      monthlyFee: '',
      discount: '',
      status: 'active'
    })
    setEditMode(false)
    setEditStudentId(null)
    setError(null)
  }

  // Handle Delete Student
  const handleDeleteStudent = async (id: string, name: string) => {
    if (!confirm(`This student has fee history. Do you want to mark them as inactive instead?`)) {
      return
    }

    try {
      setError(null)
      await AcademicService.deactivateStudent(id)
      setSuccessMessage(`Marked student "${name}" as inactive.`)
      await refreshStudentsList()
    } catch (err: any) {
      console.error('Error deactivating student:', err)
      setError(err?.message || 'Failed to update student record status.')
    }
  }

  // Handle Fee Payment Form Submit
  const handleFeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!feeForm.studentId) {
      setError('Please select a student to attribute payment.')
      return
    }
    const selectedStudent = students.find(s => s.id === feeForm.studentId)
    if (selectedStudent?.status !== 'active') {
      setError('Cannot record fee payment for a non-active student.')
      return
    }
    if (!feeForm.amount || Number(feeForm.amount) <= 0) {
      setError('Tuition payment amount must be a positive number.')
      return
    }

    try {
      setError(null)
      const inputData = {
        student_id: feeForm.studentId,
        month: feeForm.month,
        year: Number(feeForm.year),
        amount: Number(feeForm.amount),
        receipt_url: feeForm.receiptUrl || null
      }

      await AcademicService.recordFeePayment(inputData)
      setSuccessMessage('Fee payment transaction logged successfully!')
      
      // Reset Form (keep same student for consecutive logging if necessary, just clear amount/receipt)
      setFeeForm(prev => ({
        ...prev,
        amount: '',
        receiptUrl: ''
      }))
      
      // Refresh selected student payments list
      const payments = await AcademicService.getStudentFeePayments(feeForm.studentId)
      setSelectedStudentPayments(payments)
    } catch (err: any) {
      console.error('Error recording fee payment:', err)
      setError(err?.message || 'Failed to save fee payment.')
    }
  }



  if (loading && students.length === 0) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Enabling secure administration modules...</span>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Top Title Section */}
      <div className={styles.headerSection}>
        <div className={styles.titleContainer}>
          <h1 className={styles.pageTitle}>Academic Administration</h1>
          <p className={styles.pageSubtitle}>
            Enforce tuition structures, manage student enrollment rosters, and invoice payment receipts.
          </p>
        </div>
      </div>

      {/* Tabs Menu Controls */}
      <div className={styles.tabsContainer}>
        <button
          onClick={() => { setActiveTab('students'); setError(null); }}
          className={`${styles.tabBtn} ${activeTab === 'students' ? styles.tabBtnActive : ''}`}
        >
          Student Registry CRUD
        </button>
        <button
          onClick={() => { setActiveTab('fees'); setError(null); }}
          className={`${styles.tabBtn} ${activeTab === 'fees' ? styles.tabBtnActive : ''}`}
        >
          Log Tuition Fees
        </button>
      </div>

      {/* Action Notification Banners */}
      {successMessage && (
        <div className={styles.successBanner}>
          <svg
            className={styles.successIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className={styles.errorBanner}>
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
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div className={styles.errorText}>{error}</div>
        </div>
      )}

      {/* Tab Panel: Student Registry CRUD */}
      {activeTab === 'students' && (
        <div className={styles.contentSplit}>
          {/* Add / Edit Form Card */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <svg
                  className={styles.sectionIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                  />
                </svg>
                <span>{editMode ? 'Modify Student' : 'Enroll Student'}</span>
              </h2>
              {editMode && (
                <span className={styles.badgeInactive} style={{ textTransform: 'uppercase' }}>
                  Edit Mode
                </span>
              )}
            </div>

            <form onSubmit={handleStudentSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Admission No *</label>
                <input
                  type="text"
                  placeholder="e.g. ADM-202"
                  value={studentForm.admissionNo}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, admissionNo: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Jane Doe"
                  value={studentForm.fullName}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, fullName: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Father's Name</label>
                <input
                  type="text"
                  placeholder="e.g. Richard Doe"
                  value={studentForm.fatherName}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, fatherName: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Phone Number</label>
                <input
                  type="tel"
                  placeholder="e.g. 0422999888"
                  value={studentForm.phone}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, phone: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Class / Grade Level</label>
                <input
                  type="text"
                  placeholder="e.g. Grade 12"
                  value={studentForm.className}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, className: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Monthly Fee (PKR) *</label>
                <input
                  type="number"
                  placeholder="e.g. 1500"
                  value={studentForm.monthlyFee}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, monthlyFee: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Tuition Discount (PKR)</label>
                <input
                  type="number"
                  placeholder="e.g. 200"
                  value={studentForm.discount}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, discount: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Enrollment Status</label>
                <select
                  value={studentForm.status}
                  onChange={(e) => setStudentForm(prev => ({ ...prev, status: e.target.value }))}
                  className={styles.select}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="graduated">Graduated</option>
                  <option value="transferred">Transferred</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </div>

              <div className={styles.btnRow}>
                {editMode && (
                  <button type="button" onClick={handleCancelEdit} className={styles.btnSecondary}>
                    Cancel
                  </button>
                )}
                <button type="submit" className={styles.btnPrimary}>
                  {editMode ? 'Update Record' : 'Enroll Scholar'}
                </button>
              </div>
            </form>
          </div>

          {/* Student List Registry Table */}
          <div className={styles.sectionCard} style={{ flexGrow: 1 }}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <svg
                  className={styles.sectionIcon}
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
                <span>Tuition Registry ({
                  students.filter(item => {
                    if (statusFilter === 'all') return true
                    return item.status === statusFilter
                  }).length
                })</span>
              </h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className={styles.select}
                style={{ width: 'auto', minWidth: '150px', padding: '0.4rem 0.75rem', height: 'auto' }}
              >
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
                <option value="graduated">Graduated Only</option>
                <option value="transferred">Transferred Only</option>
                <option value="withdrawn">Withdrawn Only</option>
                <option value="all">All Students</option>
              </select>
            </div>

            {students.length === 0 ? (
              <div className={styles.emptyState}>
                <svg
                  className={styles.emptyIcon}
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
                <h3>No Registered Students</h3>
                <p>Add a student using the form on the left to begin ledger administration.</p>
              </div>
            ) : (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Student Info</th>
                      <th>Class</th>
                      <th>Monthly Fee</th>
                      <th>Discount</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students
                      .filter((item) => {
                        if (statusFilter === 'all') return true
                        return item.status === statusFilter
                      })
                      .map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className={styles.studentName}>{item.full_name || 'Unnamed Student'}</div>
                          <div className={styles.studentMeta}>
                            Adm: {item.admission_no || 'N/A'} | Father: {item.father_name || 'N/A'}
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{item.class_name || 'Unassigned'}</td>
                        <td>{formatCurrency(item.monthly_fee || 0)}</td>
                        <td style={{ color: '#fbbf24' }}>{formatCurrency(item.discount || 0)}</td>
                        <td>
                          {item.status === 'active' && <span className={styles.badgeActive}>Active</span>}
                          {item.status === 'inactive' && <span className={styles.badgeInactive}>Inactive</span>}
                          {item.status === 'graduated' && (
                            <span className={styles.badgeActive} style={{ backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderColor: 'rgba(59, 130, 246, 0.2)' }}>
                              Graduated
                            </span>
                          )}
                          {item.status === 'transferred' && (
                            <span className={styles.badgeInactive} style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.2)' }}>
                              Transferred
                            </span>
                          )}
                          {item.status === 'withdrawn' && (
                            <span className={styles.badgeInactive} style={{ backgroundColor: 'rgba(100, 116, 139, 0.1)', color: '#94a3b8', borderColor: 'rgba(100, 116, 139, 0.2)' }}>
                              Withdrawn
                            </span>
                          )}
                          {!['active', 'inactive', 'graduated', 'transferred', 'withdrawn'].includes(item.status || '') && (
                            <span className={styles.badgeInactive}>{item.status || 'Unknown'}</span>
                          )}
                        </td>
                        <td>
                          <div className={styles.actionsCell}>
                            <button
                              title="Edit Student Profile"
                              onClick={() => handleStartEdit(item)}
                              className={`${styles.actionIconBtn} ${styles.actionEdit}`}
                            >
                              <svg
                                className={styles.tableIcon}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                            {item.status === 'active' && (
                              <button
                                title="Deactivate Student Record"
                                onClick={() => handleDeleteStudent(item.id, item.full_name || 'Unnamed Student')}
                                className={`${styles.actionIconBtn} ${styles.actionDelete}`}
                              >
                                <svg
                                  className={styles.tableIcon}
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button>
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
        </div>
      )}

      {/* Tab Panel: Record Fee Payments */}
      {activeTab === 'fees' && (
        <div className={styles.contentSplit}>
          {/* Record Tuition Fee Form */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <svg
                  className={styles.sectionIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <span>Record Fee Invoice</span>
              </h2>
            </div>

            <form onSubmit={handleFeeSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Select Student *</label>
                <select
                  value={feeForm.studentId}
                  onChange={(e) => setFeeForm(prev => ({ ...prev, studentId: e.target.value }))}
                  className={styles.select}
                  required
                >
                  <option value="">-- Choose Student --</option>
                  {[...students]
                    .sort((a, b) => {
                      if (a.status === 'active' && b.status !== 'active') return -1
                      if (a.status !== 'active' && b.status === 'active') return 1
                      return 0
                    })
                    .map(s => (
                      <option key={s.id} value={s.id}>
                        {s.status === 'active'
                          ? s.full_name
                          : `[${s.status ? s.status.charAt(0).toUpperCase() + s.status.slice(1) : 'Inactive'}] ${s.full_name}`
                        } ({s.admission_no || 'No Adm'})
                      </option>
                    ))
                  }
                </select>
                {feeForm.studentId && students.find(s => s.id === feeForm.studentId)?.status !== 'active' && (
                  <div style={{ color: '#f87171', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 500 }}>
                    ⚠️ This student is not active. You cannot log new tuition fees for non-active scholars.
                  </div>
                )}
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Invoice Billing Month *</label>
                <select
                  value={feeForm.month}
                  onChange={(e) => setFeeForm(prev => ({ ...prev, month: e.target.value }))}
                  className={styles.select}
                  required
                >
                  {MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Invoice Year *</label>
                <select
                  value={feeForm.year}
                  onChange={(e) => setFeeForm(prev => ({ ...prev, year: e.target.value }))}
                  className={styles.select}
                  required
                >
                  {YEARS.map(y => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Paid Amount (PKR) *</label>
                <input
                  type="number"
                  placeholder="e.g. 1300"
                  value={feeForm.amount}
                  onChange={(e) => setFeeForm(prev => ({ ...prev, amount: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Receipt Document URL (Optional)</label>
                <input
                  type="url"
                  placeholder="e.g. https://receipts.com/invoice-01"
                  value={feeForm.receiptUrl}
                  onChange={(e) => setFeeForm(prev => ({ ...prev, receiptUrl: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <button
                type="submit"
                className={styles.btnPrimary}
                style={{
                  marginTop: '0.5rem',
                  opacity: feeForm.studentId && students.find(s => s.id === feeForm.studentId)?.status !== 'active' ? 0.5 : 1,
                  cursor: feeForm.studentId && students.find(s => s.id === feeForm.studentId)?.status !== 'active' ? 'not-allowed' : 'pointer'
                }}
                disabled={!!(feeForm.studentId && students.find(s => s.id === feeForm.studentId)?.status !== 'active')}
              >
                Log Transaction Ledger
              </button>
            </form>
          </div>

          {/* Student Payment Ledger History */}
          <div className={styles.sectionCard} style={{ flexGrow: 1 }}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <svg
                  className={styles.sectionIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
                <span>Tuition Cash History</span>
              </h2>
            </div>

            {!feeForm.studentId ? (
              <div className={styles.emptyState}>
                <svg
                  className={styles.emptyIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                  />
                </svg>
                <h3>Select a Scholar</h3>
                <p>Choose an active student from the dropdown menu on the left to see their historical tuition ledger sheets.</p>
              </div>
            ) : selectedStudentPayments.length === 0 ? (
              <div className={styles.emptyState}>
                <svg
                  className={styles.emptyIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <h3>No Payments Logged</h3>
                <p>This student profile has no registered fee invoice records in the database.</p>
              </div>
            ) : (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Receipt ID</th>
                      <th>Billing Month</th>
                      <th>Year</th>
                      <th>Paid Amount</th>
                      <th>Receipt Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStudentPayments.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#64748b' }}>
                          {p.id.substring(0, 8)}...
                        </td>
                        <td style={{ fontWeight: 600 }}>{p.month}</td>
                        <td>{p.year}</td>
                        <td style={{ color: '#10b981', fontWeight: 700 }}>{formatCurrency(p.amount || 0)}</td>
                        <td>
                          {p.receipt_url ? (
                            <a
                              href={p.receipt_url}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#3b82f6', textDecoration: 'underline', fontWeight: 500 }}
                            >
                              View Invoice
                            </a>
                          ) : (
                            <span style={{ color: '#475569' }}>No reference upload</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
