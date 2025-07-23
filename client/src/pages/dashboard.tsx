import { useState, useEffect } from "react";
import { Users, BarChart3, Server, Download, RefreshCw } from "lucide-react";
import Sidebar from "@/components/sidebar";
import TasksPanel from "@/components/tasksTab";
import ProfilesPanel from "@/components/profilesTab";
import SettingsPanel from "@/components/settingsTab";
import { Button } from "@/components/ui/button";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/libs/api";
import { useToast } from "@/hooks/use-toast";

type ActiveTab = "tasks" | "profiles" | "settings";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("tasks");
  const [autoFetchInterval, setAutoFetchInterval] = useState<number>(30); // in seconds
  const [isAutoFetchEnabled, setIsAutoFetchEnabled] = useState<boolean>(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    // Load settings from localStorage
    const savedInterval = localStorage.getItem("autoFetchInterval");
    const savedEnabled = localStorage.getItem("autoFetchEnabled");
    
    if (savedInterval) setAutoFetchInterval(parseInt(savedInterval));
    if (savedEnabled) setIsAutoFetchEnabled(savedEnabled === "true");
  }, []);

  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;

    if (isAutoFetchEnabled && autoFetchInterval >= 5) { // Minimum 5 seconds
      intervalId = setInterval(() => {
        refreshTasks();
        toast({
          title: "Auto Fetch",
          description: "Tasks refreshed automatically",
        });
      }, autoFetchInterval * 1000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isAutoFetchEnabled, autoFetchInterval]);

  const handleAutoFetchChange = (interval: number, enabled: boolean) => {
    setAutoFetchInterval(interval);
    setIsAutoFetchEnabled(enabled);
    
    // Save to localStorage
    localStorage.setItem("autoFetchInterval", interval.toString());
    localStorage.setItem("autoFetchEnabled", enabled.toString());
  };

  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ["/api/tasks"],
    queryFn: api.tasks.list,
  });

  const { data: profiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ["/api/profiles"],
    queryFn: api.profiles.list,
  });

  const fetchTasksMutation = useMutation({
    mutationFn: api.tasks.fetchFromTaskCenter,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Success",
        description: "Tasks fetched from Task Center successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch tasks from Task Center",
        variant: "destructive",
      });
    },
  });

  const refreshTasks = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
  };

  const getLastSyncTime = () => {
    const now = new Date();
    return now.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Add running task count calculation
  const runningTaskCount = tasks.filter(task => task.status === 'RUNNING').length;

  // Add running profile count calculation
  const runningProfileCount = profiles.filter(profile => profile.status === 'RUNNING').length;

  return (
    <div className="flex h-screen bg-neutral-50">
      <Sidebar 
        activeTab={activeTab} 
        onTabChange={setActiveTab}
        taskCount={tasks.length}
        runningTaskCount={runningTaskCount}
        profileCount={profiles.length}
        runningProfileCount={runningProfileCount}
      />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header Bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-neutral-800">
                {activeTab === "tasks" ? "Tasks" : 
                 activeTab === "profiles" ? "Profiles" : "Settings"}
              </h2>
              <p className="text-sm text-secondary mt-1">
                Manage tasks from Center
              </p>
            </div>
           
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto">
          {activeTab === "tasks" && (
            <TasksPanel 
              tasks={tasks}
              isLoading={tasksLoading}
              onFetchTasks={() => fetchTasksMutation.mutate()}
              isFetching={fetchTasksMutation.isPending}
            />
          )}
          {activeTab === "profiles" && (
            <ProfilesPanel 
              profiles={profiles}
              isLoading={profilesLoading}
            />
          )}
          {activeTab === "settings" && (
            <SettingsPanel 
              autoFetchInterval={autoFetchInterval}
              isAutoFetchEnabled={isAutoFetchEnabled}
              onAutoFetchChange={handleAutoFetchChange}
            />
          )}
        </main>
      </div>
    </div>
  );
}
