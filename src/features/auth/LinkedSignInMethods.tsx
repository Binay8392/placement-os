import { useRef, useState } from 'react';
import { CheckCircle2, Link2, Loader2, ShieldCheck } from 'lucide-react';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { SOCIAL_PROVIDERS, socialProviderEnabled, socialAuthErrorMessage, type SocialProvider } from './socialProviders';
import { SocialProviderMark } from './SocialProviderMark';

export function LinkedSignInMethods() {
  const { user, linkSocialProvider } = useFirebaseAuth();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const running = useRef(false);
  if (!user) return null;

  const link = async (id: SocialProvider) => {
    if (running.current || !socialProviderEnabled(id)) return;
    running.current = true;
    setPending(id);
    setFeedback(null);
    try {
      const result = await linkSocialProvider(id);
      if (result.error) throw result.error;
      const label = SOCIAL_PROVIDERS.find(p => p.id === id)?.label;
      setFeedback({ error: false, text: `${label} connected to your existing PrepTrack account.` });
    } catch (error) {
      setFeedback({ error: true, text: socialAuthErrorMessage(error) });
    } finally {
      running.current = false;
      setPending(null);
    }
  };

  return <section aria-label="Linked sign-in methods" className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
    <div className="flex items-center gap-3">
      <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><ShieldCheck className="h-5 w-5" aria-hidden="true"/></div>
      <div><h2 className="font-semibold">Linked sign-in methods</h2><p className="text-sm text-muted-foreground">Connect additional ways to sign in to this account.</p></div>
    </div>
    <p className="text-sm text-muted-foreground">Link here before using a different login method. Your existing practice, history and progress stay with this account. GitHub login does not grant access to your repositories.</p>
    <div className="space-y-2">
      {SOCIAL_PROVIDERS.map(provider => {
        const connected = user.providerData.some(p => p.providerId === provider.firebaseId);
        const enabled = socialProviderEnabled(provider.id);
        return <div key={provider.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <SocialProviderMark provider={provider.id}/>
            <div><p className="text-sm font-semibold">{provider.label}</p><p className="text-xs text-muted-foreground">{connected ? 'Linked to this account' : enabled ? 'Not linked' : 'Provider setup pending'}</p></div>
          </div>
          {connected ? <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" aria-hidden="true"/> Connected</span> : <button type="button" aria-label={`Link ${provider.label}`} disabled={pending !== null || !enabled} onClick={() => void link(provider.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {pending === provider.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/> : <Link2 className="h-4 w-4" aria-hidden="true"/>}{pending === provider.id ? 'Connecting…' : 'Link account'}
          </button>}
        </div>;
      })}
    </div>
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`rounded-lg border p-3 text-sm ${feedback.error ? 'border-destructive/30 text-destructive' : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'}`}>{feedback.text}</p>}
  </section>;
}
