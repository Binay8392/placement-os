import { Github } from 'lucide-react';
import type { SocialProvider } from './socialProviders';

export function SocialProviderMark({ provider }: { provider: SocialProvider }) {
  if (provider === 'github') return <Github size={19} aria-hidden="true" className="shrink-0"/>;
  return <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
    <rect x="1" y="1" width="8.5" height="8.5" fill="#f25022"/>
    <rect x="10.5" y="1" width="8.5" height="8.5" fill="#7fba00"/>
    <rect x="1" y="10.5" width="8.5" height="8.5" fill="#00a4ef"/>
    <rect x="10.5" y="10.5" width="8.5" height="8.5" fill="#ffb900"/>
  </svg>;
}
