import React from 'react';
import { Button } from '@/components/ui/button';
import { Chrome, Copy, Trash2 } from 'lucide-react';
import type { Profile } from '@shared/schema';

interface ProfileActionsProps {
  profile: Profile;
  onOpenBrowser: (profile: Profile) => void;
  onDuplicate: (profile: Profile) => void;
  onDelete: (profile: Profile) => void;
  isOpeningBrowser?: boolean;
  isDuplicating?: boolean;
}

export const ProfileActions: React.FC<ProfileActionsProps> = ({
  profile,
  onOpenBrowser,
  onDuplicate,
  onDelete,
  isOpeningBrowser = false,
  isDuplicating = false
}) => {
  return (
    <div className="flex items-center space-x-1">
      {/* Open Browser for Testing */}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50 disabled:text-gray-300 disabled:cursor-not-allowed"
        onClick={() => onOpenBrowser(profile)}
        disabled={
          profile.status === 'RUNNING' || 
          isOpeningBrowser
        }
        title={
          profile.status === 'RUNNING' 
            ? "Cannot open browser while profile is running"
            : "Open Chrome browser for testing with profile configuration"
        }
      >
        <Chrome className="h-3 w-3" />
      </Button>
      
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        onClick={() => onDuplicate(profile)}
        disabled={isDuplicating}
        title="Duplicate profile with same configuration"
      >
        <Copy className="h-3 w-3" />
      </Button>
      
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 text-gray-400 hover:text-red-600"
        onClick={() => onDelete(profile)}
        title="Delete profile and all associated data"
      >
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  );
};