'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useAuth } from '@/store/useAuth'
import { Button } from '@/components/ui/Button'

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '', email: '', phone: '', password: '', password2: ''
  })
  const { register, isLoading } = useAuth()
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.password2) {
      toast.error('Passwords do not match!')
      return
    }
    try {
      await register(form)
      toast.success('Account created! Set up your store.')
      router.push('/setup')
    } catch (err: any) {
      const errors = err?.response?.data
      const msg = errors
        ? Object.values(errors).flat().join(' ')
        : 'Registration failed.'
      toast.error(msg)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12"
      style={{ background: 'var(--bg)' }}>
      <div className="card w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'var(--primary)' }}>
            <span className="text-white text-2xl font-bold">P</span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>Create Account</h1>
          <p style={{ color: 'var(--text-muted)' }} className="mt-1">Start your free POS journey</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { name: 'username', label: 'Username', type: 'text', placeholder: 'johndoe' },
            { name: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
            { name: 'phone', label: 'Phone (optional)', type: 'tel', placeholder: '03xx-xxxxxxx' },
            { name: 'password', label: 'Password', type: 'password', placeholder: '••••••••' },
            { name: 'password2', label: 'Confirm Password', type: 'password', placeholder: '••••••••' },
          ].map(({ name, label, type, placeholder }) => (
            <div key={name}>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text)' }}>
                {label}
              </label>
              <input
                name={name}
                type={type}
                className="input"
                value={(form as any)[name]}
                onChange={handleChange}
                placeholder={placeholder}
                required={name !== 'phone'}
              />
            </div>
          ))}
          {/* <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full text-center disabled:opacity-60"
          >
            {isLoading ? 'Creating account…' : 'Create Account'}
          </button> */}

          <Button
          className='w-full'
          type='submit'
          disabled={isLoading}
          >
            {isLoading ? 'Creating account…' : 'Create Account'}
          </Button>
        </form>

        <p className="text-center mt-6 text-sm" style={{ color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--primary)' }} className="font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
