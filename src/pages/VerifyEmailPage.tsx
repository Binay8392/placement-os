import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MailCheck, RefreshCw, LogOut } from 'lucide-react';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { useToast } from '@/hooks/use-toast';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { getFirebaseErrorMessage } from '@/lib/firebaseErrors';

const COOLDOWN_SECONDS = 60;

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading, needsEmailVerification, sendVerificationEmail, reloadUser, signOut } = useFirebaseAuth();

  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate('/auth', { replace: true });
    else if (!needsEmailVerification) navigate('/', { replace: true });
  }, [user, loading, needsEmailVerification, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const handleResend = async () => {
    setResending(true);
    const { error } = await sendVerificationEmail();
    setResending(false);
    if (error) {
      toast({ title: 'Could not send email', description: getFirebaseErrorMessage(error), variant: 'destructive' });
      return;
    }
    setCooldown(COOLDOWN_SECONDS);
    toast({ title: 'Verification email sent', description: 'Check your inbox (and spam folder).' });
  };

  const handleCheck = async () => {
    setChecking(true);
    try {
      const verified = await reloadUser();
      if (verified) {
        toast({ title: 'Email verified', description: 'Welcome to PrepTrack OS!' });
        navigate('/', { replace: true });
      } else {
        toast({
          title: 'Not verified yet',
          description: 'Your email is not verified yet. Please check your inbox.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({ title: 'Check failed', description: getFirebaseErrorMessage(error), variant: 'destructive' });
    } finally {
      setChecking(false);
    }
  };

  if (loading || !user) {
    return <AuthLayout><div className="pt-auth-header" role="status"><Loader2 className="pt-auth-spinner" size={26} /><p style={{ marginTop: 14 }}>Loading your account…</p></div></AuthLayout>;
  }

  return (
    <AuthLayout>
      <div className="pt-auth-verify-icon"><MailCheck size={30} aria-hidden="true" /></div>
      <header className="pt-auth-header">
        <h1>Verify your email</h1>
        <p>Open the verification link sent to your email address, then return here to continue.<span className="pt-auth-email">{user.email}</span></p>
      </header>
      <div className="pt-auth-stack">
        <button type="button" className="pt-auth-primary" onClick={handleCheck} disabled={checking || resending}>
          {checking && <Loader2 className="pt-auth-spinner" size={18} aria-hidden="true" />}
          I've verified my email
        </button>
        <button type="button" className="pt-auth-secondary" onClick={handleResend} disabled={resending || checking || cooldown > 0}>
          {resending ? <Loader2 className="pt-auth-spinner" size={18} aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />}
          {cooldown > 0 ? `Resend verification email (${cooldown}s)` : 'Resend verification email'}
        </button>
        <p className="pt-auth-helper">Didn't get it? Check your spam folder. Verification links expire after a while — just resend a new one.</p>
        <button type="button" className="pt-auth-text-button pt-auth-back" onClick={() => void signOut()} disabled={ checking || resending}><LogOut size={17} aria-hidden="true" /> Sign out</button>
      </div>
    </AuthLayout>
  );
}

