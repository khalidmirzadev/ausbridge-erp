'use client'

import { useEffect } from 'react'

export default function TestPage() {
    useEffect(() => {
        console.log('🔥 TEST PAGE IS RUNNING')

        alert('Supabase test page is running')
    }, [])

    return (
        <div style={{ padding: 20 }}>
            Supabase Test Running... Check console
        </div>
    )
}