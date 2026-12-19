import { cn } from '@/lib/utils';
import preptrackLogo from '@/assets/preptrack-logo.png';
import preptrackMark from '@/assets/preptrack-mark.png';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
  iconOnly?: boolean;
}

const sizes = {
  sm: { lockup: 'w-36', mark: 'h-8 w-8', tagline: 'text-[10px]' },
  md: { lockup: 'w-48', mark: 'h-10 w-10', tagline: 'text-xs' },
  lg: { lockup: 'w-60', mark: 'h-14 w-14', tagline: 'text-sm' },
};

export function Logo({ size = 'md', showTagline = false, className, iconOnly = false }: LogoProps) {
  if (iconOnly) {
    return (
      <img
        src={preptrackMark}
        alt="PrepTrackOS"
        width={192}
        height={192}
        className={cn('shrink-0 rounded-lg object-contain', sizes[size].mark, className)}
      />
    );
  }

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      <img
        src={preptrackLogo}
        alt="PrepTrackOS"
        width={936}
        height={160}
        className={cn('block h-auto max-w-full rounded-md object-contain', sizes[size].lockup)}
      />
      {showTagline && (
        <p className={cn('mt-1 tracking-wide text-muted-foreground', sizes[size].tagline)}>
          Personal Placement System
        </p>
      )}
    </div>
  );
}
