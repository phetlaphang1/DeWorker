import React from 'react';
import { Users, Eye, EyeOff } from 'lucide-react';
import type { Profile } from '@shared/schema';

interface ProfileIndicatorProps {
  profile: Profile;
}

export const ProfileIndicator: React.FC<ProfileIndicatorProps> = ({ profile }) => (
  <div className="flex items-center gap-2">
    {/* Incognito Mode Indicator */}
    <div 
      className={`h-8 w-8 p-0 flex items-center justify-center rounded ${
        profile.isIncognito
          ? "text-blue-600 bg-transparent"
          : "text-gray-600 dark:text-gray-400 bg-transparent"
      }`}
      title={profile.isIncognito ? "Incognito profile" : "Regular profile"}
    >
      <Users className="h-4 w-4" />
    </div>
    {/* Headless Mode Indicator */}
    <div 
      className={`h-8 w-8 p-0 flex items-center justify-center rounded ${
        profile.isHeadless
          ? "text-blue-600 bg-transparent"
          : "text-gray-600 dark:text-gray-400 bg-transparent"
      }`}
      title={profile.isHeadless ? "Headless profile" : "Regular profile"}
    >
      {profile.isHeadless ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </div>
  </div>
);