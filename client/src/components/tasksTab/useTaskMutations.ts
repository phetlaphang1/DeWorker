import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/libs/api";
import { useToast } from "@/hooks/use-toast";
import type { Task } from '@shared/schema';

export const useTaskMutations = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const launchTaskMutation = useMutation({
    mutationFn: async (params: { 
      taskId: number; 
      profileId?: number;
      useRandomProfile?: boolean;
    }) => {
      const { taskId, profileId, useRandomProfile } = params;
      
      // Build request body
      const body: any = {};
      if (profileId) {
        body.profileId = profileId;
      } else if (useRandomProfile) {
        body.useRandomProfile = true;
      }
      
      console.log("Launching task with params:", { taskId, ...body });
      
      const response = await fetch(`/api/tasks/${taskId}/launch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to launch task");
      }
      
      const result = await response.json();
      console.log("Task launch response:", result);
      return result;
    },
    onSuccess: (data, params) => {
      toast({
        title: `Task [${params.taskId}] Started`,
        description: `Task is now running${params.profileId ? ` with profile ${params.profileId}` : ''}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any, params) => {
      toast({
        title: `Task [${params.taskId}] Launch Failed`,
        description: error.message || "Failed to launch task",
        variant: "destructive",
      });
    },
  });

  const stopTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      console.log("Stopping task:", taskId);
      
      const response = await fetch(`/api/tasks/${taskId}/stop`, {
        method: "POST",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to stop task");
      }
      
      const result = await response.json();
      console.log("Task stop response:", result);
      return result;
    },
    onSuccess: (data, taskId) => {
      toast({
        title: `Task [${taskId}] Stopped`,
        description: `Task execution stopped successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any, taskId) => {
      toast({
        title: `Task [${taskId}] Stop Failed`,
        description: error.message || "Failed to stop task",
        variant: "destructive",
      });
    },
  });

  const markTaskCompletedMutation = useMutation({
    mutationFn: async (taskId: number) => {
      const response = await fetch(`/api/tasks/${taskId}/complete`, {
        method: "POST",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to mark task as completed");
      }
      
      return response.json();
    },
    onSuccess: (data, taskId) => {
      toast({
        title: "Task Completed",
        description: `Task ${taskId} marked as completed`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to mark task as completed",
        variant: "destructive",
      });
    },
  });

  const clearTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      const response = await fetch(`/api/tasks/${taskId}/clear`, {
        method: "POST",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to clear task");
      }
      
      return response.json();
    },
    onSuccess: (data, taskId) => {
      toast({
        title: "Task Cleared",
        description: `Task ${taskId} has been cleared and ready to run again`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to clear task",
        variant: "destructive",
      });
    },
  });

  const assignProfileMutation = useMutation({
    mutationFn: async ({ taskId, profileId }: { taskId: number; profileId: number | null }) => {
      const response = await fetch(`/api/tasks/${taskId}/assign-profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to assign profile");
      }
      
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Profile Assigned",
        description: variables.profileId 
          ? `Profile ${variables.profileId} assigned to task ${variables.taskId}`
          : `Profile unassigned from task ${variables.taskId}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: (error: any) => {
      toast({
        title: "Assignment Failed",
        description: error.message || "Failed to assign profile",
        variant: "destructive",
      });
    },
  });

  return {
    launchTaskMutation,
    stopTaskMutation,
    markTaskCompletedMutation,
    clearTaskMutation,
    assignProfileMutation,
  };
};