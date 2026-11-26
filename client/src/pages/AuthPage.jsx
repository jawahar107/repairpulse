import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, ErrorText, Label, inputClass } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/Toast.jsx';

const DEMO = [
  ['Customer', 'priya@repairpulse.dev', 'demo123'],
  ['Technician (plumber)', 'selvi@repairpulse.dev', 'demo123'],
  ['Technician (electrician)', 'karthik@repairpulse.dev', 'demo123'],
  ['Admin', 'admin@repairpulse.dev', 'admin123'],
];

const homeFor = (user) => (user.role === 'technician' ? (user.hasTechProfile ? '/tech' : '/tech/setup') : user.role === 'admin' ? '/admin' : '/');

export default function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const flash = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: params.get('role') === 'technician' ? 'technician' : 'customer' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const done = (user) => {
    flash(`Welcome${isLogin ? ' back' : ''}, ${user.name.split(' ')[0]}!`);
    const next = params.get('next');
    navigate(next && user.role === 'customer' ? next : homeFor(user), { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      done(isLogin ? await login(form.email, form.password) : await register(form));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6">
        <h1 className="text-2xl font-extrabold text-slate-900">{isLogin ? 'Log in' : 'Create your account'}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isLogin ? 'Welcome back to RepairPulse.' : 'Get repairs done, or get repair jobs near you.'}
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4">
          {!isLogin && (
            <>
              <div>
                <Label>I want to</Label>
                <div className="grid grid-cols-2 gap-2">
                  {[['customer', '🏠', 'Get something repaired'], ['technician', '🧰', 'Offer repair services']].map(([role, icon, text]) => (
                    <button
                      type="button"
                      key={role}
                      onClick={() => setForm((f) => ({ ...f, role }))}
                      className={`rounded-xl p-3 text-left ring-1 transition ${form.role === role ? 'bg-brand-50 ring-2 ring-brand-600' : 'ring-slate-200 hover:ring-slate-300'}`}
                    >
                      <span className="text-2xl">{icon}</span>
                      <span className="mt-1 block text-sm font-semibold text-slate-900">{text}</span>
                    </button>
                  ))}
                </div>
              </div>
              <label className="block">
                <Label>{form.role === 'technician' ? 'Name or business name' : 'Full name'}</Label>
                <input className={inputClass} value={form.name} onChange={set('name')} autoComplete="name" required />
              </label>
              <label className="block">
                <Label>Phone</Label>
                <input className={inputClass} value={form.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" placeholder="98765 43210" required />
              </label>
            </>
          )}
          <label className="block">
            <Label>Email</Label>
            <input type="email" className={inputClass} value={form.email} onChange={set('email')} autoComplete="email" required />
          </label>
          <label className="block">
            <Label>Password</Label>
            <input type="password" className={inputClass} value={form.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={6} required />
          </label>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full" size="lg" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}</Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          {isLogin ? 'New to RepairPulse? ' : 'Already have an account? '}
          <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-brand-700 hover:underline">
            {isLogin ? 'Create an account' : 'Log in'}
          </Link>
        </p>
      </Card>

      {isLogin && (
        <Card className="mt-4 p-4">
          <p className="text-sm font-semibold text-slate-800">Demo accounts</p>
          <p className="mb-2 text-xs text-slate-500">Tip: log in as a customer in one tab and a technician in another tab to see live updates.</p>
          <div className="grid gap-1.5">
            {DEMO.map(([label, email, password]) => (
              <button
                key={email}
                type="button"
                className="flex justify-between rounded-lg px-3 py-2 text-left text-sm ring-1 ring-slate-200 hover:bg-slate-50"
                onClick={() => setForm((f) => ({ ...f, email, password }))}
              >
                <span className="font-medium text-slate-800">{label}</span>
                <span className="text-slate-500">{email}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
