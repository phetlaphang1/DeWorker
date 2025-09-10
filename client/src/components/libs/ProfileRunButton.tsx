import React from 'react';
import { Button } from '@/components/ui/button';
import { Play, Square } from 'lucide-react';
import type { Profile } from '@shared/schema';

interface ProfileRunButtonProps {
  profileId: number;
  profiles: Profile[];
  onRun: (profileId: number) => void;
  onStop: (profileId: number) => void;
}

export const ProfileRunButton: React.FC<ProfileRunButtonProps> = ({
  profileId,
  profiles,
  onRun,
  onStop
}) => {
  const profile = profiles.find(p => p.id === profileId);
  if (!profile) return null;

  const isRunning = profile.status === 'RUNNING';

  return (
    <Button
      variant="ghost"
      size="sm"
      className={`h-7 w-7 p-0 ${
        isRunning 
          ? "text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100" 
          : "text-green-600 hover:text-green-700 hover:bg-green-50"
      }`}
      onClick={() => {
        if (isRunning) {
          onStop(profileId);
        } else {
          onRun(profileId);
        }
      }}
    >
      {isRunning ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
    </Button>
  );
};