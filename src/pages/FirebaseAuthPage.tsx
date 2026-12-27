import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { useStore } from '@/lib/store';
import { getFirebaseErrorMessage } from '@/lib/firebaseErrors';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { SOCIAL_PROVIDERS, socialProviderEnabled, socialAuthErrorMessage, type SocialProvider } from '@/features/auth/socialProviders';
import { SocialProviderMark } from '@/features/auth/SocialProviderMark';

type AuthView = 'signin' | 'signup' | 'forgot';
type PendingAction = AuthView | 'google' | SocialProvider;

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.35-.35-2.09s.13-1.43.35-2.09V7.07H2.18a11 11 0 0 0 0 9.86z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

export default function FirebaseAuthPage() {
  const navigate = useNavigate();
  const { user, loading, signUp, signIn, signInWithGoogle, signInWithSocial, resetPassword, needsEmailVerification } = useFirebaseAuth();
  const { updateProfile } = useStore();
  const [view, setView] = useState<AuthView>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [degree, setDegree] = useState('');
  const [semester, setSemester] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const submitting = useRef(false);
  const busy = pending !== null;

  useEffect(() => {
    if (user && !loading && !busy) {
      navigate(needsEmailVerification ? '/verify-email' : '/', { replace: true });
    }
  }, [user, loading, busy, needsEmailVerification, navigate]);

  const switchView = (next: AuthView) => {
    if (submitting.current || next === view) return;
    setView(next);
    setPassword('');
    setShowPassword(false);
    setError('');
    setNotice('');
  };

  const run = async (action: PendingAction, task: () => Promise<void>) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(action);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (err) {
      setError(action === 'github' || action === 'microsoft' ? socialAuthErrorMessage(err) : getFirebaseErrorMessage(err));
    } finally {
      submitting.current = false;
      setPending(null);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const address = email.trim();
    void run(view, async () => {
      if (view === 'forgot') {
        const result = await resetPassword(address);
        if (result.error && (result.error as { code?: string }).code !== 'auth/user-not-found') throw result.error;
        setNotice('If an account exists for this email, a password reset link will arrive in your inbox. Check spam if needed.');
      } else if (view === 'signup') {
        const result = await signUp(address, password, name.trim());
        if (result.error) throw result.error;
        updateProfile({ name: name.trim() || 'User', degree: degree.trim(), semester: parseInt(semester, 10) || 1, email: address });
        navigate('/verify-email', { replace: true });
      } else {
        const result = await signIn(address, password);
        if (result.error) throw result.error;
      }
    });
  };

  const handleGoogle = () => {
    void run('google', async () => {
      const result = await signInWithGoogle();
      if (result.error) throw result.error;
    });
  };

  const handleSocial = (provider: SocialProvider) => {
    void run(provider, async () => {
      const result = await signInWithSocial(provider);
      if (result.error) throw result.error;
    });
  };

  if (loading || (user && !busy)) {
    return <AuthLayout><div className="pt-auth-header" role="status"><Loader2 className="pt-auth-spinner" size={26} /><p style={{ marginTop: 14 }}>Opening your workspace…</p></div></AuthLayout>;
  }

  const isSignup = view === 'signup';
  const isForgot = view === 'forgot';
  const title = isForgot ? 'Reset your password' : isSignup ? 'Create your account' : 'Welcome back';
  const subtitle = isForgot ? 'Enter your email to receive a password reset link.' : isSignup ? 'Start building your placement journey.' : 'Sign in to continue your placement preparation.';

  return (
    <AuthLayout>
      {isForgot && <button type="button" className="pt-auth-text-button pt-auth-back" onClick={() => switchView('signin')} disabled={busy}><ArrowLeft size={16} aria-hidden="true" /> Back to sign in</button>}
      <header className="pt-auth-header"><h1>{title}</h1><p>{subtitle}</p></header>

      {!isForgot && <>
        <div className="pt-auth-mode" role="group" aria-label="Account mode">
          <button type="button" aria-pressed={view === 'signin'} disabled={busy} onClick={() => switchView('signin')}>Sign in</button>
          <button type="button" aria-pressed={isSignup} disabled={busy} onClick={() => switchView('signup')}>Create account</button>
        </div>
        <div className="pt-auth-social">
        <button type="button" className="pt-auth-google" onClick={handleGoogle} disabled={busy}>
          {pending === 'google' ? <Loader2 className="pt-auth-spinner" size={19} aria-hidden="true" /> : <GoogleMark />}
          {pending === 'google' ? 'Connecting…' : 'Continue with Google'}
        </button>
        <div className="pt-auth-social-pair">
          {SOCIAL_PROVIDERS.map(provider => {
            const enabled = socialProviderEnabled(provider.id);
            return <button type="button" key={provider.id} className="pt-auth-google pt-auth-social-option" onClick={() => handleSocial(provider.id)} disabled={busy || !enabled} aria-label={enabled ? `Continue with ${provider.label}` : `${provider.label} login — unavailable`} title={enabled ? undefined : 'Provider setup pending'}>
              {pending === provider.id ? <Loader2 className="pt-auth-spinner" size={19} aria-hidden="true"/> : <SocialProviderMark provider={provider.id}/>}
              <span>{pending === provider.id ? 'Connecting…' : provider.label}{!enabled && <small>Setup pending</small>}</span>
            </button>;
          })}
        </div>
        </div>
        <p className="pt-auth-helper pt-auth-social-helper">Already have a PrepTrack account? Sign in with your original method, then link new sign-in methods in Profile to keep your progress.</p>
        <div className="pt-auth-divider">or continue with email</div>
      </>}

      {error && <p className="pt-auth-notice pt-auth-error" role="alert">{error}</p>}
      {notice && <p className="pt-auth-notice" role="status">{notice}</p>}
      <form className="pt-auth-form" onSubmit={handleSubmit} aria-busy={busy}>
        {isSignup && <div className="pt-auth-field">
          <label htmlFor="auth-name">Full name</label>
          <div className="pt-auth-input-wrap"><UserRound size={18} className="pt-auth-input-icon" aria-hidden="true" /><input className="pt-auth-input" id="auth-name" name="name" autoComplete="name" placeholder="Your full name" required value={name} onChange={e => setName(e.target.value)} disabled={busy} /></div>
        </div>}
        <div className="pt-auth-field">
          <label htmlFor="auth-email">Email address</label>
          <div className="pt-auth-input-wrap"><Mail size={18} className="pt-auth-input-icon" aria-hidden="true" /><input className="pt-auth-input" id="auth-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></div>
        </div>
        {!isForgot && <div className="pt-auth-field">
          <div className="pt-auth-label-row"><label htmlFor="auth-password">Password</label>{!isSignup && <button type="button" className="pt-auth-text-button" onClick={() => switchView('forgot')} disabled={busy}>Forgot password?</button>}</div>
          <div className="pt-auth-input-wrap">
            <LockKeyhole size={18} className="pt-auth-input-icon" aria-hidden="true" />
            <input className="pt-auth-input pt-auth-password" id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'} required minLength={isSignup ? 6 : undefined} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
            <button className="pt-auth-eye" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} disabled={busy}>{showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
          </div>
        </div>}
        {isSignup && <div className="pt-auth-field-row">
          <div className="pt-auth-field"><label htmlFor="auth-degree">Degree <span className="pt-auth-helper">(optional)</span></label><input className="pt-auth-input" id="auth-degree" name="degree" placeholder="B.Tech CSE" value={degree} onChange={e => setDegree(e.target.value)} disabled={busy} /></div>
          <div className="pt-auth-field"><label htmlFor="auth-semester">Semester <span className="pt-auth-helper">(optional)</span></label><select className="pt-auth-select" id="auth-semester" name="semester" value={semester} onChange={e => setSemester(e.target.value)} disabled={busy}><option value="">Select</option>{Array.from({length: 8}, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}</select></div>
        </div>}
        <button type="submit" className="pt-auth-primary" disabled={busy}>
          {pending === view ? <Loader2 className="pt-auth-spinner" size={18} aria-hidden="true" /> : null}
          {pending === view ? 'Please wait…' : isForgot ? 'Send reset link' : isSignup ? 'Create account' : 'Sign in'}
          {pending !== view && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </form>

      {isSignup && <p className="pt-auth-helper" style={{ marginTop: 14 }}>You’ll verify your email before accessing your workspace.</p>}
      {!isForgot && <div className="pt-auth-bottom">
        {isSignup ? 'Already have an account?' : 'New to PrepTrack?'}
        <button className="pt-auth-text-button" type="button" onClick={() => switchView(isSignup ? 'signin' : 'signup')} disabled={busy}>{isSignup ? 'Sign in' : 'Create an account'}</button>
      </div>}
      {!isForgot && <p className="pt-auth-helper" style={{ marginTop: 14, textAlign: 'center' }}>Want to build with us? <button type="button" className="pt-auth-text-button" disabled={busy} onClick={() => navigate('/careers')}>Explore internships and careers</button></p>}
    </AuthLayout>
  );
}

