'use client';

import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { projects } from '@/utils/projects';
import { secondaryBtnStyles } from '@/app/commonStyles';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CloseProjectDialog } from '../../components/CloseProjectDialog';
import { DeleteProjectDialog } from '../../components/DeleteProjectDialog';
import TextEditor from '@/components/TextEditor';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useAccessStore } from '@/stores/useAccessStore';
import { ProjectAction } from '@/consts';
import { PageLoader } from '@/components/PageLoader';

interface ProjectSettingsFormProps {
  project: IProject;
}

export function ProjectSettingsForm({ project }: ProjectSettingsFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [formData, setFormData] = useState({
    name: project.name,
    project_key: project.project_key || '',
    start_date: project.start_date || '',
    end_date: project.end_date || '',
    description: project.description,
    environment: project.environment || '',
    readme: project.readme,
  });
  const { toast } = useToast();
  const router = useRouter();
  const { can, role, isLoading } = useProjectAccess({
    projectId: project.id,
  });

  if (isLoading) return <PageLoader label="Loading project settings..." />;
  if (!can(ProjectAction.VIEW_SETTINGS)) {
    return (
      <div>You don&apos;t have permission to manage project settings.</div>
    );
  }

  const handleUpdateProject = async () => {
    try {
      setIsSaving(true);
      await projects.management.update(project.id, {
        ...formData,
        start_date: formData.start_date || null,
        end_date: formData.end_date || null,
      });
      toast({
        title: 'Success',
        description: 'Project settings updated successfully',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update project settings',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseProject = async () => {
    try {
      await projects.management.close(project.id);
      toast({
        title: 'Success',
        description: 'Project closed successfully',
      });
      router.push('/projects');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to close project',
      });
    }
  };

  const handleDeleteProject = async () => {
    try {
      await projects.management.delete(project.id);
      useAccessStore.getState().reset();
      router.push('/projects');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete project',
      });
    }
  };

  return (
    <>
      <div className="space-y-4 max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2 sm:col-span-2">
            <Label>Project Name</Label>
            <Input
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Project Key</Label>
            <Input
              value={formData.project_key}
              maxLength={8}
              placeholder="e.g. TSK"
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  project_key: e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, ''),
                }))
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Start Date</Label>
            <Input
              type="date"
              value={formData.start_date}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, start_date: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label>End Date</Label>
            <Input
              type="date"
              value={formData.end_date}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, end_date: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
          />
        </div>

        <div className="space-y-2">
          <Label>Environment (Staging / Prod URLs & Notes)</Label>
          <TextEditor
            content={formData.environment}
            onChange={(text) =>
              setFormData((prev) => ({ ...prev, environment: text }))
            }
            isEditable
          />
        </div>

        <div className="space-y-2">
          <Label>README</Label>
          <TextEditor
            content={formData.readme}
            onChange={(text) =>
              setFormData((prev) => ({ ...prev, readme: text }))
            }
            isEditable
          />
        </div>

        <Button
          onClick={handleUpdateProject}
          disabled={isSaving}
          className={cn(secondaryBtnStyles)}
        >
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSaving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      <div className="my-20">
        <h1 className="text-xl my-3">Danger zone</h1>
        <div className="border border-red-500 rounded-md">
          {can(ProjectAction.CLOSE_PROJECT) && (
            <div className="flex justify-between items-center px-4 py-3">
              <div>
                <p className="text-sm font-medium">Close Project</p>
                <p className="text-sm text-gray-800 dark:text-gray-400">
                  Closing a project will disable its workflows & remove it from
                  the list of open projects.
                </p>
              </div>
              <Button
                className={cn(
                  secondaryBtnStyles,
                  'text-red-500 dark:text-red-400'
                )}
                onClick={() => setShowCloseDialog(true)}
              >
                Close this project
              </Button>
            </div>
          )}

          {can(ProjectAction.DELETE_PROJECT) && (
            <>
              <Separator className="my-2" />
              <div className="flex justify-between items-center px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Delete Project</p>
                  <p className="text-sm text-gray-800 dark:text-gray-400">
                    Once you delete a project, there is no going back. Please be
                    certain.
                  </p>
                </div>
                <Button
                  className={cn(
                    secondaryBtnStyles,
                    'text-red-500 dark:text-red-400'
                  )}
                  onClick={() => setShowDeleteDialog(true)}
                >
                  Delete this project
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      <CloseProjectDialog
        open={showCloseDialog}
        onOpenChange={setShowCloseDialog}
        onConfirm={handleCloseProject}
      />

      <DeleteProjectDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        onConfirm={handleDeleteProject}
        projectName={project.name}
      />
    </>
  );
}
