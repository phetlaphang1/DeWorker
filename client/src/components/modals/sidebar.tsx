import {
  ListTodo,
  Users,
  Settings,
  Server,
  Download,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Sun,
  Moon,
  Twitter,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/contexts/ThemeContext";

interface SidebarProps {
  activeTab: "tasks" | "profiles" | "settings" | "twitter-caring";
  onTabChange: (tab: "tasks" | "profiles" | "settings" | "twitter-caring") => void;
  taskCount: number;
  runningTaskCount: number;
  profileCount: number;
  runningProfileCount: number;
}

export default function Sidebar({
  activeTab,
  onTabChange,
  taskCount,
  runningTaskCount,
  profileCount,
  runningProfileCount,
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isTwitterCaring, setIsTwitterCaring] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Fetch settings to get isTwitterCaring flag
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/settings');
        const data = await response.json();
        if (data.profileSettings?.isTwitterCaring !== undefined) {
          setIsTwitterCaring(data.profileSettings.isTwitterCaring);
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error);
      }
    };
    fetchSettings();
  }, []);

  return (
    <div
      className={`${isCollapsed ? "w-20" : "w-64"} bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col transition-all duration-300`}
    >
      {/* Header */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-700 relative">
        <div className="flex items-center space-x-3">
          
          {!isCollapsed && (
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                Worker
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Task & Profile Management
              </p>
            </div>
          )}
        </div>
        {/* Collapse button positioned absolutely */}
       
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 p-4">
        <div className="space-y-4">
          {/* Task Management Section */}
          <div>
            <ul>
              <li>
                <button
                  onClick={() => onTabChange("tasks")}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md ${
                    activeTab === "tasks"
                      ? "bg-primary text-white"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                  } ${isCollapsed ? "justify-center" : ""}`}
                  title={isCollapsed ? "Tasks" : ""}
                >
                  <ListTodo
                    className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`}
                  />
                  {!isCollapsed && (
                    <div className="flex items-center justify-between w-full">
                      <span>Tasks</span>
                      <div className="flex gap-1">
                        <span className={`text-sm font-medium ${activeTab === 'tasks' ? 'text-white' : 'text-muted-foreground'}`}>
                          {taskCount}
                        </span>
                        {runningTaskCount > 0 && (
                          <span className="text-sm font-medium">({runningTaskCount})</span>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              </li>
            </ul>
          </div>

          {/* Profile Management Section */}
          <div>
            <ul>
              <li>
                <button
                  onClick={() => onTabChange("profiles")}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md ${
                    activeTab === "profiles"
                      ? "bg-primary text-white"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                  } ${isCollapsed ? "justify-center" : ""}`}
                  title={isCollapsed ? "Profiles" : ""}
                >
                  <Users className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`} />
                  {!isCollapsed && (
                    <div className="flex items-center justify-between w-full">
                      <span>Profiles</span>
                      <div className="flex gap-1">
                        <span className={`text-sm font-medium ${activeTab === 'profiles' ? 'text-white' : 'text-muted-foreground'}`}>
                          {profileCount}
                        </span>
                        {runningProfileCount > 0 && (
                          <span className="text-sm font-medium">({runningProfileCount})</span>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              </li>
              {isTwitterCaring && (
                <li>
                  <button
                    onClick={() => onTabChange("twitter-caring")}
                    className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md ${
                      activeTab === "twitter-caring"
                        ? "bg-primary text-white"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                    } ${isCollapsed ? "justify-center" : "ml-6"}`}
                    title={isCollapsed ? "Twitter Caring" : ""}
                  >
                    <Twitter className={`w-5 h-5 ${isCollapsed ? "" : "mr-3"}`} />
                    {!isCollapsed && "Twitter Caring"}
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* System Management Section */}
          <div>
            <ul>
              <li>
                <button
                  onClick={() => onTabChange("settings")}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md ${
                    activeTab === "settings"
                      ? "bg-primary text-white"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                  } ${isCollapsed ? "justify-center" : ""}`}
                  title={isCollapsed ? "Settings" : ""}
                >
                  <Settings
                    className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`}
                  />
                  {!isCollapsed && "Settings"}
                </button>
              </li>
            </ul>
          </div>
          {/* Collapse Button */}
          <div>
            <ul>
              <li>
                <button
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 ${isCollapsed ? "justify-center" : ""}`}
                  title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                >
                  {isCollapsed ? (
                    <ChevronRight
                      className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`}
                    />
                  ) : (
                    <ChevronLeft
                      className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`}
                    />
                  )}
                  {!isCollapsed && "Collapse"}
                </button>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* Theme Toggle Section */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <ul>
          <li>
            <button
              onClick={toggleTheme}
              className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 ${isCollapsed ? "justify-center" : ""}`}
              title={isCollapsed ? (theme === 'light' ? "Switch to Dark Mode" : "Switch to Light Mode") : ""}
            >
              {theme === 'light' ? (
                <Moon className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`} />
              ) : (
                <Sun className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`} />
              )}
              {!isCollapsed && (theme === 'light' ? "Dark Mode" : "Light Mode")}
            </button>
          </li>
        </ul>
      </div>

      {/* Logout Section */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <ul>
          <li>
            <button
              onClick={() => {
                localStorage.removeItem('token');
                window.location.href = '/login';
              }}
              className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 ${isCollapsed ? "justify-center" : ""}`}
              title={isCollapsed ? "Logout" : ""}
            >
              <LogOut className={`w-6 h-6 ${isCollapsed ? "" : "mr-3"}`} />
              {!isCollapsed && "Logout"}
            </button>
          </li>
        </ul>
      </div>

      {/* Connection Status */}
      {!isCollapsed && (
        <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-accent rounded-full animate-pulse"></div>
              <span className="text-secondary dark:text-gray-300">Task Center Connected</span>
            </div>
            <span className="text-xs text-gray-400 dark:text-gray-500">2min ago</span>
          </div>
        </div>
      )}
    </div>
  );
}
