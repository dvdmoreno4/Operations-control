import { ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, errorMessage } from '../lib/apiClient';
import { Alert, Field, inputClass, primaryButton } from './ui';

/** What children of LoginGate get: logout and whether the session is admin. */
export type Session = { logout: () => Promise<void>; admin: boolean };

type Access = 'user' | 'admin';

const ACCESS_TABS: { key: Access; label: string; icon: typeof Users; field: string; help: string }[] = [
  { key: 'user', label: 'Equipo', icon: Users, field: 'Clave del equipo', help: 'Consulta el plano, los expedientes y registra datos.' },
  {
    key: 'admin',
    label: 'Administrador',
    icon: ShieldCheck,
    field: 'Clave de administrador',
    help: 'Acepta proyectos, marca sus hitos y pone la evaluación discrecional (0 a 100) de cada trabajador.',
  },
];

function LoginForm({ onLoggedIn, adminConfigured }: { onLoggedIn: (admin: boolean) => void; adminConfigured: boolean }) {
  const [access, setAccess] = useState<Access>('user');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const tab = ACCESS_TABS.find((t) => t.key === access) ?? ACCESS_TABS[0];
  const blocked = access === 'admin' && !adminConfigured;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLoggedIn((await api<{ admin: boolean }>('/api/auth', 'POST', { password, as: access })).admin);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass rounded-xl p-6 space-y-4 max-w-sm mx-auto mt-12">
      <h2 className="text-lg font-semibold tracking-tight">Acceso</h2>
      <div role="tablist" aria-label="Tipo de acceso" className="grid grid-cols-2 gap-1 rounded-lg border border-border p-1">
        {ACCESS_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={access === key}
            onClick={() => {
              setAccess(key);
              setPassword('');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              access === key ? 'bg-[#283d8c] text-white' : 'text-ink/70 hover:bg-border/40'
            }`}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-ink/60">{tab.help}</p>
      {blocked ? (
        <p role="alert" className="text-xs text-danger">
          El acceso de administrador no está activo: falta configurar ADMIN_PASSWORD en Vercel.
        </p>
      ) : (
        <Field label={tab.field}>
          <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
        </Field>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <button type="submit" className={`${primaryButton} w-full`} disabled={busy || blocked}>
        {busy ? 'Entrando...' : access === 'admin' ? 'Entrar como administrador' : 'Entrar'}
      </button>
    </form>
  );
}

/** Renders children only with a valid session; children get logout and the admin flag. */
export function LoginGate({ children }: { children: (session: Session) => ReactNode }) {
  /** null while loading, false when logged out, otherwise the role. */
  const [state, setState] = useState<null | false | { admin: boolean }>(null);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ authenticated: boolean; admin: boolean; adminConfigured: boolean }>('/api/auth')
      .then((session) => {
        setAdminConfigured(session.adminConfigured);
        setState(session.authenticated ? { admin: session.admin } : false);
      })
      .catch((e) => {
        setState(false);
        setError(errorMessage(e));
      });
  }, []);

  async function logout() {
    await api('/api/auth', 'DELETE').catch(() => undefined);
    setState(false);
  }

  if (state === null) return <p className="text-sm text-ink/60 p-6">Cargando...</p>;
  if (state === false) {
    return (
      <>
        {error && <Alert>{error}</Alert>}
        <LoginForm adminConfigured={adminConfigured} onLoggedIn={(admin) => setState({ admin })} />
      </>
    );
  }
  return <>{children({ logout, admin: state.admin })}</>;
}
