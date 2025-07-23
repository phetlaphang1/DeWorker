import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Clock, Save, AlertTriangle } from "lucide-react";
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

interface SettingsPanelProps {
  autoFetchInterval: number;
  isAutoFetchEnabled: boolean;
  onAutoFetchChange: (interval: number, enabled: boolean) => void;
}

export default function SettingsPanel({ 
  autoFetchInterval, 
  isAutoFetchEnabled,
  onAutoFetchChange
}: SettingsPanelProps) {
  const [localInterval, setLocalInterval] = useState<string>(autoFetchInterval.toString());
  const [localEnabled, setLocalEnabled] = useState<boolean>(isAutoFetchEnabled);
  const [isTerminatingChrome, setIsTerminatingChrome] = useState<boolean>(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState<boolean>(false);
  const [executionStatus, setExecutionStatus] = useState({
    runningTasks: 0,
    runningProfiles: 0
  });
  const { toast } = useToast();

  useEffect(() => {
    const fetchExecutionStatus = async () => {
      try {
        const response = await fetch('/api/execution-status');
        const data = await response.json();
        setExecutionStatus(data);
      } catch (error) {
        console.error('Failed to fetch execution status:', error);
      }
    };
    
    // Fetch initially and set up interval if needed
    fetchExecutionStatus();
    
    // Optional: Set up polling if real-time updates are desired
    // const interval = setInterval(fetchExecutionStatus, 5000);
    // return () => clearInterval(interval);
  }, []);

  const handleSaveSettings = () => {
    const interval = parseInt(localInterval);
    
    if (interval < 5) {
      toast({
        title: "Invalid Interval",
        description: "Minimum interval is 5 seconds",
        variant: "destructive",
      });
      return;
    }

    onAutoFetchChange(interval, localEnabled);
    
    toast({
      title: "Settings Saved",
      description: `Auto-fetch ${localEnabled ? 'enabled' : 'disabled'} with ${interval}s interval`,
    });
  };

  const handleTerminateChrome = async () => {
    setShowConfirmDialog(false);
    setIsTerminatingChrome(true);
    try {
      const response = await fetch('/api/terminate-chrome', { method: 'POST' });
      const result = await response.json();
      toast({
        title: result.killed > 0 ? "Success" : "Info",
        description: result.message || 
          (result.killed > 0 
            ? `${result.killed} Chrome process(es) terminated` 
            : "No Chrome processes found"),
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to terminate Chrome processes",
        variant: "destructive",
      });
    } finally {
      setIsTerminatingChrome(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Auto Fetch Settings
          </CardTitle>
          <CardDescription>
            Configure how often tasks are automatically refreshed
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-4">
            <Checkbox
              id="auto-fetch"
              checked={localEnabled}
              onCheckedChange={(checked) => setLocalEnabled(checked === true)}
            />
            <Label htmlFor="auto-fetch" className="font-medium">
              Enable Auto Fetch
            </Label>
            <Input
              type="number"
              min="5"
              value={localInterval}
              onChange={(e) => setLocalInterval(e.target.value)}
              placeholder="seconds"
              className="w-24"
              disabled={!localEnabled}
            />
            <span className="text-sm text-muted-foreground">seconds</span>
          </div>
          
          <div className="pt-4 border-t">
            <Button onClick={handleSaveSettings} className="w-full">
              <Save className="h-4 w-4 mr-2" />
              Save Settings
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            System Actions
          </CardTitle>
          <CardDescription>
            Manage system processes and troubleshooting
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">Execution Status</h4>
                <p className="text-muted-foreground">
                  {executionStatus.runningTasks} running task(s), {executionStatus.runningProfiles} running profile(s)
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Terminate Chrome Processes</h4>
              <p className="text-sm text-muted-foreground">
                Force close all running Chrome instances
              </p>
            </div>
            <Button 
              variant="destructive" 
              onClick={() => setShowConfirmDialog(true)}
              disabled={isTerminatingChrome}
            >
              <AlertTriangle className="mr-2 h-4 w-4" />
              {isTerminatingChrome ? "Terminating..." : "Terminate"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Chrome Termination</AlertDialogTitle>
            <AlertDialogDescription>
              This will forcefully terminate all Chrome processes. Any unsaved work in Chrome may be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleTerminateChrome}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Terminate Chrome
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}