import React from 'react';
import { Button } from '@/components/ui/button';
import { Activity, ExternalLink } from 'lucide-react';
import type { Profile } from '@shared/schema';
import { ProfileIndicator } from './ProfileIndicator';
import { ProfileRunButton } from './ProfileRunButton';

interface ProfileExecutionActionsProps {
  profile: Profile;
  profiles: Profile[];
  onRun: (profileId: number) => void;
  onStop: (profileId: number) => void;
  onViewLog: (profile: Profile) => void;
  onViewOutput: (profile: Profile) => void;
}

export const ProfileExecutionActions: React.FC<ProfileExecutionActionsProps> = ({
  profile,
  profiles,
  onRun,
  onStop,
  onViewLog,
  onViewOutput
}) => {
  return (
    <div className="flex items-center space-x-1">
      <ProfileIndicator profile={profile} />
      <ProfileRunButton 
        profileId={profile.id} 
        profiles={profiles}
        onRun={onRun}
        onStop={onStop}
      />
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        onClick={() => onViewLog(profile)}
        title="View log file"
      >
        <Activity className="h-3 w-3" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        onClick={() => onViewOutput(profile)}
        title="Show output files"
      >
        <ExternalLink className="h-3 w-3" />
      </Button>
    </div>
  );
};