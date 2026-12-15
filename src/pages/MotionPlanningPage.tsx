import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import MotionPlanning from '@/features/game-arena/games/MotionPlanning/MotionPlanning';

export default function MotionPlanningPage() {
  const { user } = useFirebaseAuth();
  return <MotionPlanning key={user?.uid} uid={user!.uid} />;
}
