import {
  Search,
  RefreshCw,
  Clock,
  User,
  Server,
  Edit,
  Play,
  Trash2,
  CheckSquare,
  FileText,
  Eye,
  EyeOff,
  FileImage,
  FileVideo,
  FileAudio,
  Archive,
  Code,
  File,
  Download,
  UserPlus,
  Check,
  X,
  Square,
  Activity,
  Copy,
  ExternalLink,
  Users,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "@/libs/api";
import { apiRequest } from "@/libs/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import TaskDetailsModal from "./taskDetails";
import ProfileDetailsModal from "./profileDetails";
import ScriptDetailsModal from "./scriptDetails";
import { RealtimeLogViewer, LogDetailsModal, OutputDetailsModal } from "./lib/actionsColumn";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Task, TaskCenterTask } from "@shared/schema";
import { ProfileAssignment } from './profileAssignment';
import {
  getStatusBadgeVariant,
  getStatusBadgeClasses,
  mapLegacyStatus
} from './lib/executionStatus';

interface TasksPanelProps {
  tasks: Task[];
  isLoading: boolean;
  onFetchTasks: () => void;
  isFetching: boolean;
}

export default function TasksPanel({
  tasks,
  isLoading,
  onFetchTasks,
  isFetching,
}: TasksPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Modal states
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailsOpen, setTaskDetailsOpen] = useState(false);
  const [profileDetailsOpen, setProfileDetailsOpen] = useState(false);
  const [scriptDetailsOpen, setScriptDetailsOpen] = useState(false);
  const [selectedProfileData, setSelectedProfileData] = useState<any>(null);
  const [selectedScriptData, setSelectedScriptData] = useState<any>(null);
  const [logDetails, setLogDetails] = useState<{
    taskId: number;
    content: string;
  } | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [outputDetails, setOutputDetails] = useState<{
    taskId: number;
    files: any[];
    path: string;
  } | null>(null);
  const [isOutputModalOpen, setIsOutputModalOpen] = useState(false);
  // Profile selection modal states
  const [isProfileSelectionOpen, setIsProfileSelectionOpen] = useState(false);
  const [taskForProfileSelection, setTaskForProfileSelection] = useState<Task | null>(null);
  // Clear confirmation modal states
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [taskToBeCleared, setTaskToBeCleared] = useState<Task | null>(null);
  
  // Task running state management - allow multiple tasks to run simultaneously
  const [runningTaskIds, setRunningTaskIds] = useState<Set<number>>(new Set());
  // Headless mode state for each task
  const [taskHeadlessMode, setTaskHeadlessMode] = useState<Map<number, boolean>>(new Map());
  
  // Real-time log viewer states
  const [isRealtimeLogOpen, setIsRealtimeLogOpen] = useState(false);
  const [realtimeLogTask, setRealtimeLogTask] = useState<Task | null>(null);

  // Fetch profiles for selection
  const { data: profiles = [] } = useQuery({
    queryKey: ["/api/profiles"],
    queryFn: () => fetch("/api/profiles").then(res => res.json()),
  });

  // Always enable all View/Show buttons
  const taskLogStatus = {
    [Symbol.iterator]: () => ({ next: () => ({ done: true, value: true }) }),
  };
  const taskOutputStatus = {
    [Symbol.iterator]: () => ({ next: () => ({ done: true, value: true }) }),
  };

  // Click handlers for detailed views
  const handleTaskIdClick = async (task: Task) => {
    setSelectedTask(task);
    setTaskDetailsOpen(true);
  };

  const handleProfileClick = async (task: Task) => {
    const profileData = task.profileData as TaskCenterTask['profile'] | null;
    const isDedicated = profileData?.isDedicated ?? false;
    const dedicatedProfileId = profileData?.dedicatedProfileId ?? null;
    // If task has a dedicated profile, show profile details    
    if (dedicatedProfileId) {
      try {
        const response = await fetch(`/api/profiles/${dedicatedProfileId}`);
        if (response.ok) {
          const profile = await response.json();
          setSelectedProfileData(profile);
          setProfileDetailsOpen(true);
        } else {
          toast({
            title: "Profile Not Found",
            description: "The assigned profile could not be loaded",
            variant: "destructive",
          });
        }
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to load profile information",
          variant: "destructive",
        });
      }
    } else if (!isDedicated) {
      // Load original profile data from API
      setSelectedProfileData(task.profileData);
      setProfileDetailsOpen(true);
    } else {
      // Open profile selection modal
      setTaskForProfileSelection(task);
      setIsProfileSelectionOpen(true);
    }
  };

  const handleClearClick = (task: Task) => {
    setTaskToBeCleared(task);
    setIsClearConfirmOpen(true);
  };

  const confirmClear = () => {
    if (taskToBeCleared) {
      clearTaskMutation.mutate(taskToBeCleared.id);
    }
  };

  const getDedicatedProfileName = (task: Task) => {
    const profileData = task.profileData as TaskCenterTask['profile'] | null;
    const dedicatedProfileId = profileData?.dedicatedProfileId ?? null;
    if (dedicatedProfileId) {
      const profile = profiles.find((p: any) => p.id === dedicatedProfileId);
      return profile ? profile.name : `Profile ${dedicatedProfileId}`;
    }
    return null;
  };

  const handleScriptClick = async (task: Task) => {
    // Load script data from the task's script element stored in scriptData
    if ((task as any).scriptData) {
      setSelectedScriptData((task as any).scriptData);
      setScriptDetailsOpen(true);
    } else {
      toast({
        title: "No Script Data",
        description: "This task does not have associated script information",
        variant: "destructive",
      });
    }
  };

  const handleTaskLogClick = async (task: Task) => {
    try {
      const response = await fetch(`/api/tasks/${task.id}/log`);
      if (response.ok) {
        const data = await response.json();
        setLogDetails({ taskId: task.id, content: data.content });
        setIsLogModalOpen(true);
      } else {
        toast({
          title: "No Log Found",
          description:
            "No log file exists for this task yet. Run the task first.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch log content",
        variant: "destructive",
      });
    }
  };

  const handleTaskOutputClick = async (task: Task) => {
    try {
      const response = await fetch(`/api/tasks/${task.id}/output`);
      if (response.ok) {
        const data = await response.json();
        setOutputDetails({ taskId: task.id, ...data });
        setIsOutputModalOpen(true);
      } else {
        toast({
          title: "No Output Found",
          description:
            "No output folder exists for this task yet. Run the task first.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load output files",
        variant: "destructive",
      });
    }
  };

  const handleTaskLiveLogsClick = (task: Task) => {
    setRealtimeLogTask(task);
    setIsRealtimeLogOpen(true);
  };

  // Mutation to clear task
  const clearTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      // First clear the task folder
      await fetch(`/api/tasks/${taskId}/clear`, { method: 'POST' });
      // Then delete the task
      return api.tasks.delete(taskId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Task Cleared",
        description: "Task and all associated data have been cleared successfully",
      });
      setIsClearConfirmOpen(false);
      setTaskToBeCleared(null);
    },
    onError: (error: any) => {
      toast({
        title: "Clear Failed",
        description: error.message || "Failed to clear task",
        variant: "destructive",
      });
      setIsClearConfirmOpen(false);
      setTaskToBeCleared(null);
    },
  });

  // Duplicate task to profile mutation
  const duplicateTaskMutation = useMutation({
    mutationFn: async (task: Task) => {
      // Create a profile from task data with name "Task [id] - copy"
      const profile = task.profileData as TaskCenterTask['profile'] | null;

      const profileData = {
        name: `Task ${task.id} - copy`,
        description: (profile as any).description || "",
        isHeadless: (profile as any).isHeadless || false,  
        isIncognito: (profile as any).isIncognito || false,
        browser: (profile as any).browser,
        userAgent: (profile as any).userAgent,
        customUserAgent: (profile as any).customUserAgent || "",
        viewportWidth: (profile as any).viewportWidth,
        viewportHeight: (profile as any).viewportHeight,
        timezone: (profile as any).timezone,
        language: (profile as any).language,
        useProxy: (profile as any).useProxy,
        proxyType: (profile as any).proxyType,
        proxyHost: (profile as any).proxyHost || "",
        proxyPort: (profile as any).proxyPort || "",
        proxyUsername: (profile as any).proxyUsername || "",
        proxyPassword: (profile as any).proxyPassword || "",
        customField: (profile as any).customField || null,      
      };
      
      // Create the profile
      const newProfile = await api.profiles.create(profileData);
      
      // If task has script data, copy it to the new profile
      if ((task as any).scriptData && (task as any).scriptData.content) {
        const scriptContent = (task as any).scriptData.content;
        await fetch(`/api/profiles/${(newProfile as any).id}/script`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: scriptContent }),
        });
      }
      console.log("New Profile: ", newProfile);
      return newProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      toast({
        title: "Task Duplicated",
        description: "Task has been duplicated as a new profile successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Duplication Failed",
        description: error.message || "Failed to duplicate task",
        variant: "destructive",
      });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Task> }) =>
      api.tasks.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Success",
        description: "Task updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update task",
        variant: "destructive",
      });
    },
  });

  // Task execution mutation
  const runTaskMutation = useMutation({
    mutationFn: async (params: { taskId: number; headless?: boolean }): Promise<{ execution?: { status: string; message?: string; duration?: number; browserType?: string }; message?: string }> => {
      setRunningTaskIds(prev => new Set([...Array.from(prev), params.taskId]));
      
      // Immediately update task status to RUNNING
      queryClient.setQueryData(["/api/tasks"], (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(task => 
          task.id === params.taskId 
            ? { ...task, status: "RUNNING" } 
            : task
        );
      });
    
      try {
        console.log("Start Running: ");
        // const response = await api.tasks.run(params);
        const response = await fetch(
          `/api/tasks/${params.taskId}/run` + (params.headless ? "?headless=true" : ""),
          { method: "POST" }
        );
      
        
        console.log("Complete Running: ");
        const result =  (response as any)?.data ?? response;
        console.log("Task Execution Response: ", result);
        return result;
      } catch (error) {
        console.log("Task Execution Error: ", error);
        return {
          execution: {
            status: "error",
            message: error instanceof Error ? error.message : "Task execution failed"
          }
        };
      }
    },
    onSuccess: (data, params) => { 
      const execution = data?.execution;
      console.log("Task execution: ",execution); 

      if (execution) {
        if (execution.status === "error") {
          toast({
            title: "Task Execution Failed",
            description: execution.message || "Script execution failed",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Task Executed Successfully",
            description: `Script completed in ${execution.duration}ms using ${execution.browserType} browser`,
          });
        }
      } else {
        toast({
          title: `Task [${params.taskId}] Executed Completely`,
          description: data?.message || "Task execution finished",
        });
      }
      setRunningTaskIds(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(params.taskId);
        return newSet;
      });
      // Refresh tasks to update status
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any, params) => {
      console.error("Task execution error:", error);
      toast({
        title: "Task Execution Failed",
        description: error.message || "Failed to execute task",
        variant: "destructive",
      });
      setRunningTaskIds(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(params.taskId);
        return newSet;
      });
      // Refresh tasks to update status after error
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  // Stop task execution
  const stopTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      const response = await apiRequest("POST", `/api/tasks/${taskId}/stop`);
      return response.json();
    },
    onSuccess: (_, taskId) => {
      setRunningTaskIds(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(taskId);
        return newSet;
      });
      // Refresh tasks to update status after stop
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({
        title: "Task Stopped",
        description: "Task execution and Chrome processes terminated",
      });
    },
    onError: (error) => {
      console.error("Error stopping task:", error);
      toast({
        title: "Error",
        description: "Failed to stop task execution",
        variant: "destructive",
      });
    },
  });

  const stopTaskExecution = (taskId: number) => {
    stopTaskMutation.mutate(taskId);
  };

  const getPriorityBadgeVariant = (priority: string) => {
    if (!priority) return "outline";
    switch (priority.toLowerCase()) {
      case "high":
        return "destructive";
      case "medium":
        return "secondary";
      case "low":
        return "outline";
      default:
        return "outline";
    }
  };

  const formatTimeAgo = (date: Date | string | null) => {
    if (!date) return "Never";
    const now = new Date();
    const then = new Date(date);
    const diffInHours = Math.floor(
      (now.getTime() - then.getTime()) / (1000 * 60 * 60),
    );

    if (diffInHours < 1) return "Less than 1 hour ago";
    if (diffInHours < 24) return `${diffInHours} hours ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} days ago`;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Skeleton className="h-10 w-48" />
        </div>
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Task Controls */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            onClick={onFetchTasks}
            disabled={isFetching}
            className="bg-accent text-white hover:bg-emerald-600"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            {isFetching ? "Refreshing..." : "Refresh"}
          </Button>
          <div className="relative">
            <Input
              type="text"
              placeholder="Search tasks..."
              className="pl-10 w-64"
            />
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Task Grid */}
      {tasks.length === 0 ? (
        <div className="text-center py-12">
          <CheckSquare className="mx-auto h-12 w-12 text-gray-300 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No tasks available
          </h3>
          <p className="text-gray-500 mb-6">
            Refresh tasks from Task Center to get started
          </p>
          <Button
            onClick={onFetchTasks}
            disabled={isFetching}
            className="bg-primary text-white hover:bg-blue-700"
          >
            {isFetching ? "Refreshing..." : "Refresh Tasks from Task Center"}
          </Button>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-[50px]">ID</TableHead>
                <TableHead className="w-[200px]">Name</TableHead>
                <TableHead className="w-[200px]">Profile</TableHead>
                <TableHead className="w-[200px]">Script</TableHead>
                <TableHead className="w-[200px]">Actions</TableHead>
                <TableHead className="w-[50px]">Status</TableHead>
                <TableHead className="w-[50px]">Handle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.sort((a, b) => a.id - b.id).map((task, index) => (
                <TableRow
                  key={task.id}
                  className={`hover:bg-gray-100 h-10 ${index % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                >
                  <TableCell className="font-medium text-sm">
                    <button
                      onClick={() => handleTaskIdClick(task)}
                      className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    >
                      {task.id}
                    </button>
                  </TableCell>
                  <TableCell className="text-sm text-left">
                    <div className="max-w-md">
                      {task.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-left">
                    <div className="max-w-md flex items-center gap-2">                     
                      <button
                        onClick={() => handleProfileClick(task)}
                        className={`font-medium hover:underline cursor-pointer truncate text-left ${
                          (task.profileData as any).dedicatedProfileId 
                            ? "text-emerald-600 hover:text-emerald-800 bg-emerald-50 px-2 py-1 rounded" 
                            : !(task.profileData as any).isDedicated 
                              ? "text-blue-600 hover:text-blue-800" 
                              : "text-gray-500 hover:text-blue-600"
                        }`}
                        title={
                          (task.profileData as any).dedicatedProfileId 
                            ? "Dedicated profile assigned - click to view or change" 
                            : !(task.profileData as any).isDedicated 
                              ? "Original profile from Task Center - click to view details" 
                              : "No profile assigned - click to select a profile"
                        }
                      >
                        {getDedicatedProfileName(task as any) || ((task as any).profileData?.name) || "No Profile"}
                      </button>
                    </div>
                  </TableCell>            
                  <TableCell className="text-sm text-left">
                    <div className="max-w-md">
                      <button
                        onClick={() => handleScriptClick(task)}
                        className="font-medium hover:underline cursor-pointer truncate text-left text-blue-600 hover:text-blue-800"
                        title={((task as any).scriptData?.name) || 'View script'}
                      >
                        {((task as any).scriptData?.name) || "No Script"}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center space-x-1">
                      {/* Incognito Mode Indicator */}
                      <div 
                        className={`h-8 w-8 p-0 flex items-center justify-center rounded ${
                          (task.profileData as any)?.isIncognito
                            ? "text-gray-600 bg-gray-50"
                            : "text-blue-600 bg-blue-50"
                        }`}
                        title={(task.profileData as any)?.isIncognito ? "Incognito profile" : "Regular profile"}
                      >
                        <Users className="h-4 w-4" />
                      </div>
                      {/* Headless Mode Indicator */}
                      <div 
                        className={`h-8 w-8 p-0 flex items-center justify-center rounded ${
                          (task.profileData as any)?.isHeadless
                            ? "text-gray-600 bg-gray-50" 
                            : "text-blue-600 bg-blue-50"
                        }`}
                        title={(task.profileData as any)?.isHeadless ? "Headless profile" : "Regular profile"}
                      >
                        {(task.profileData as any)?.isHeadless ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </div>
                      
                      {/* Run/Stop Button */}
                      {runningTaskIds.has(task.id) ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => stopTaskExecution(task.id)}
                          title="Stop task execution"
                        >
                          <Square className="h-3 w-3 fill-current" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50 disabled:text-gray-300 disabled:cursor-not-allowed"
                          onClick={() => runTaskMutation.mutate({ 
                            taskId: task.id, 
                            headless: taskHeadlessMode.get(task.id) || false 
                          })}
                          disabled={
                            (!(task.profileData as any).dedicatedProfileId && (!task.profileData || !task.scriptData))
                          }
                          title={
                            (task.profileData as any).dedicatedProfileId
                              ? "Execute task with dedicated profile configuration"
                              : (!task.profileData || !task.scriptData)
                                ? "Task missing profile or script data"
                                : "Execute task script with profile configuration"
                          }
                        >
                          <Play className="h-3 w-3" />
                        </Button>
                      )}
                      
                      {/* Real-time Log Button - changed to green */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                        onClick={() => handleTaskLiveLogsClick(task)}
                        title="View real-time logs"
                      >
                        <Activity className="h-3 w-3" />
                      </Button>

                      {/* Log Button */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={() => handleTaskLogClick(task)}
                        title="View log file"
                      >
                        <FileText className="h-3 w-3" />
                      </Button>
                      {/* Output Button */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={() => handleTaskOutputClick(task)}
                        title="Show output files"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-left">
                    <div className="max-w-md">
                      <Badge
                        variant={getStatusBadgeVariant(mapLegacyStatus(task.status))}
                        className={`text-xs ${getStatusBadgeClasses(mapLegacyStatus(task.status))}`}
                      >
                        {task.status
                          ? task.status.replace("_", " ").toUpperCase()
                          : "UNKNOWN"}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                        onClick={() => duplicateTaskMutation.mutate(task)}
                        title="Duplicate task to profile"
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => handleClearClick(task)}
                        title="Clear task"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modal Components */}
      <TaskDetailsModal
        task={selectedTask}
        isOpen={taskDetailsOpen}
        onClose={() => setTaskDetailsOpen(false)}
      />

      <ProfileDetailsModal
        profileData={selectedProfileData}
        isOpen={profileDetailsOpen}
        onClose={() => setProfileDetailsOpen(false)}
        isTaskProfile={true}
      />

      <ScriptDetailsModal
        scriptData={selectedScriptData}
        isOpen={scriptDetailsOpen}
        onClose={() => setScriptDetailsOpen(false)}
      />

      {/* Log Details Modal */}
      <LogDetailsModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        title={`Task Log - Task ${logDetails?.taskId}`}
        content={logDetails?.content || ""}
      />

      {/* Output Details Modal */}
      <OutputDetailsModal
        isOpen={isOutputModalOpen}
        onClose={() => setIsOutputModalOpen(false)}
        title={`Output Folder - Task ${outputDetails?.taskId}`}
        path={outputDetails?.path || ""}
        files={outputDetails?.files || []}
        baseUrl={`/api/tasks/${outputDetails?.taskId}`}
      />

      {/* Profile Selection Modal */}
      <ProfileAssignment
        isOpen={isProfileSelectionOpen}
        onOpenChange={setIsProfileSelectionOpen}
        task={taskForProfileSelection}
        profiles={profiles}
      />

      {/* Clear Confirmation Dialog */}
      <AlertDialog open={isClearConfirmOpen} onOpenChange={setIsClearConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Task</AlertDialogTitle>
            <AlertDialogDescription>
              All created data for this task including profiles, logs, output files, and dedicated profile assignment will be cleared permanently. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmClear}
              disabled={clearTaskMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {clearTaskMutation.isPending ? "Clearing..." : "Clear Task"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Real-time Log Viewer */}
      <RealtimeLogViewer
        isOpen={isRealtimeLogOpen}
        onClose={() => setIsRealtimeLogOpen(false)}
        profileId={realtimeLogTask?.id || 0}
        profileName={`Task ${realtimeLogTask?.id}`}
        isRunning={realtimeLogTask ? runningTaskIds.has(realtimeLogTask.id) : false}
      />
    </div>
  );
}
