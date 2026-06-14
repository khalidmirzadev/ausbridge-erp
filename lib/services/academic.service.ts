import { supabase } from '../supabaseClient'

export interface Student {
  id: string
  admission_no: string | null
  full_name: string | null
  father_name: string | null
  phone: string | null
  class_name: string | null
  monthly_fee: number | null
  discount: number
  status: 'active' | 'inactive' | string
  created_at: string
}

export interface StudentFeePayment {
  id: string
  student_id: string | null
  amount: number | null
  month: string | null
  year: number | null
  paid_at: string
  receipt_url: string | null
}

export type CreateStudentInput = Partial<Omit<Student, 'id' | 'created_at'>>
export type UpdateStudentInput = Partial<Omit<Student, 'id' | 'created_at'>>

/**
 * Service for the Academic Module (Students & Student Fee Records)
 */
export const AcademicService = {
  /**
   * Retrieves all students.
   */
  async getStudents() {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve students: ${error.message}`)
    }
    return data as Student[]
  },

  /**
   * Retrieves a single student by id.
   */
  async getStudentById(id: string) {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      throw new Error(`Failed to retrieve student: ${error.message}`)
    }
    return data as Student
  },

  /**
   * Creates a new student.
   */
  async createStudent(student: CreateStudentInput) {
    const { data, error } = await supabase
      .from('students')
      .insert(student)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to create student: ${error.message}`)
    }
    return data as Student
  },

  /**
   * Updates an existing student record by id.
   */
  async updateStudent(id: string, updates: UpdateStudentInput) {
    const { data, error } = await supabase
      .from('students')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to update student: ${error.message}`)
    }
    return data as Student
  },

  /**
   * Deactivates a student record by setting status to inactive.
   */
  async deactivateStudent(id: string) {
    const { error } = await supabase
      .from('students')
      .update({ status: 'inactive' })
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to deactivate student: ${error.message}`)
    }
    return true
  },

  /**
   * Retrieves all fee payments registered for a specific student.
   */
  async getStudentFeePayments(studentId: string) {
    const { data, error } = await supabase
      .from('fee_payments')
      .select('*')
      .eq('student_id', studentId)
      .order('paid_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve fee payments for student ${studentId}: ${error.message}`)
    }
    return data as StudentFeePayment[]
  },

  /**
   * Records a new fee payment.
   */
  async recordFeePayment(payment: Partial<Omit<StudentFeePayment, 'id' | 'paid_at'>>) {
    const { data, error } = await supabase
      .from('fee_payments')
      .insert(payment)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to record student fee payment: ${error.message}`)
    }
    return data as StudentFeePayment
  }
}

