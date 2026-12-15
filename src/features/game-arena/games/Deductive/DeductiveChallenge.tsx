import { GameSession } from '../../components/GameSession';
import type { ChallengeProps } from '../challengeTypes';

export default function DeductiveChallenge(props: ChallengeProps) {
  return <GameSession {...props} />;
}
