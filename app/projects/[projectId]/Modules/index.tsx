'use client';

import React, { useMemo, useState } from 'react';
import {
  Code2,
  FolderKanban,
  Layers,
  Loader2,
  Pin,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { useModulesQueries } from '@/hooks/usePmsQueries';
import { useProjectQueries } from '@/hooks/useProjectQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { ProjectAction } from '@/consts';
import { API_METHOD_STYLES, isMissingSchemaError } from '@/lib/pms-helpers';
import TextEditor from '@/components/TextEditor';
import { PageLoader } from '@/components/PageLoader';
import { IssueTypeIcon } from '@/components/IssueTypeIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

interface ModulesViewProps {
  projectId: string;
}

export const ModulesView = ({ projectId }: ModulesViewProps) => {
  const { user } = useCurrentUser();
  const { can } = useProjectAccess({ projectId });
  const canEdit = can(ProjectAction.UPDATE_TASKS);
  const { toast } = useToast();
  const { projectTasks = [] } = useProjectQueries(projectId);

  const {
    modulesList,
    featuresList,
    apiDocsList,
    isLoadingModules,
    isLoadingFeatures,
    createModule,
    isCreatingModule,
    deleteModule,
    createFeature,
    isCreatingFeature,
    updateFeature,
    isUpdatingFeature,
    deleteFeature,
    createApiDoc,
    isCreatingApiDoc,
    deleteApiDoc,
  } = useModulesQueries(projectId);

  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);

  // Add Module Modal
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [moduleName, setModuleName] = useState('');
  const [moduleDesc, setModuleDesc] = useState('');

  // Add Feature Modal
  const [showFeatureModal, setShowFeatureModal] = useState(false);
  const [featureTitle, setFeatureTitle] = useState('');
  const [featureDesc, setFeatureDesc] = useState('');
  const [featurePlanned, setFeaturePlanned] = useState(false);

  // Add API Doc Modal
  const [showApiModal, setShowApiModal] = useState(false);
  const [apiName, setApiName] = useState('');
  const [apiEndpoint, setApiEndpoint] = useState('');
  const [apiMethod, setApiMethod] = useState<ApiMethod>('GET');
  const [apiAuth, setApiAuth] = useState(true);
  const [apiDesc, setApiDesc] = useState('');
  const [apiParams, setApiParams] = useState('');
  const [apiResponse, setApiResponse] = useState('');
  const [apiNotes, setApiNotes] = useState('');

  // Feature Tech Docs editing state
  const activeModuleId = selectedModuleId || modulesList[0]?.id || null;
  const moduleFeatures = useMemo(
    () => featuresList.filter((f) => f.module_id === activeModuleId),
    [featuresList, activeModuleId]
  );
  const activeFeature = useMemo(() => {
    if (selectedFeatureId) {
      const found = featuresList.find((f) => f.id === selectedFeatureId);
      if (found) return found;
    }
    return moduleFeatures[0] || null;
  }, [featuresList, selectedFeatureId, moduleFeatures]);

  const featureApiDocs = useMemo(
    () =>
      activeFeature
        ? apiDocsList.filter((d) => d.feature_id === activeFeature.id)
        : [],
    [apiDocsList, activeFeature]
  );

  const featureTasks = useMemo(
    () =>
      activeFeature
        ? projectTasks.filter((t) => t.feature_id === activeFeature.id)
        : [],
    [projectTasks, activeFeature]
  );

  const [frontendDraft, setFrontendDraft] = useState<string | null>(null);
  const [backendDraft, setBackendDraft] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState<string | null>(null);

  const resetDrafts = () => {
    setFrontendDraft(null);
    setBackendDraft(null);
    setDescDraft(null);
  };

  const handleCreateModule = async () => {
    if (!moduleName.trim()) return;
    try {
      const created = await createModule({
        project_id: projectId,
        name: moduleName.trim(),
        description: moduleDesc.trim(),
        created_by: user?.id || null,
      });
      setSelectedModuleId(created.id);
      setModuleName('');
      setModuleDesc('');
      setShowModuleModal(false);
      toast({ title: 'Module created' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to create module',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  const handleCreateFeature = async () => {
    if (!featureTitle.trim() || !activeModuleId) return;
    try {
      const created = await createFeature({
        project_id: projectId,
        module_id: activeModuleId,
        title: featureTitle.trim(),
        description: featureDesc.trim(),
        planned: featurePlanned,
        created_by: user?.id || null,
      });
      setSelectedFeatureId(created.id);
      resetDrafts();
      setFeatureTitle('');
      setFeatureDesc('');
      setFeaturePlanned(false);
      setShowFeatureModal(false);
      toast({ title: 'Feature created' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to create feature',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  const handleSaveFeatureDocs = async () => {
    if (!activeFeature) return;
    try {
      await updateFeature({
        id: activeFeature.id,
        updates: {
          description: descDraft ?? activeFeature.description,
          frontend_doc: frontendDraft ?? activeFeature.frontend_doc,
          backend_doc: backendDraft ?? activeFeature.backend_doc,
        },
      });
      resetDrafts();
      toast({ title: 'Feature documentation saved' });
    } catch {
      toast({ variant: 'destructive', title: 'Failed to save documentation' });
    }
  };

  const handleTogglePlanned = async () => {
    if (!activeFeature) return;
    try {
      await updateFeature({
        id: activeFeature.id,
        updates: { planned: !activeFeature.planned },
      });
    } catch {
      toast({ variant: 'destructive', title: 'Failed to update feature' });
    }
  };

  const handleCreateApiDoc = async () => {
    if (!apiName.trim() || !activeFeature) return;
    try {
      await createApiDoc({
        project_id: projectId,
        feature_id: activeFeature.id,
        name: apiName.trim(),
        endpoint: apiEndpoint.trim(),
        method: apiMethod,
        auth_required: apiAuth,
        description: apiDesc.trim(),
        parameters: apiParams.trim(),
        response: apiResponse.trim(),
        notes: apiNotes.trim(),
        created_by: user?.id || null,
      });
      setApiName('');
      setApiEndpoint('');
      setApiMethod('GET');
      setApiAuth(true);
      setApiDesc('');
      setApiParams('');
      setApiResponse('');
      setApiNotes('');
      setShowApiModal(false);
      toast({ title: 'API endpoint documented' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to save API doc',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  if (isLoadingModules || isLoadingFeatures) {
    return <PageLoader label="Loading modules & features..." />;
  }

  return (
    <div className="py-4 px-2 sm:px-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            Modules, Features & API Docs
          </h2>
          <p className="text-xs text-muted-foreground">
            Break down the project into modules, functional features, frontend/backend technical specs, and API documentation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <Button
              size="sm"
              onClick={() => setShowModuleModal(true)}
              className={cn(successBtnStyles, 'h-8 text-xs gap-1.5')}
            >
              <Plus className="w-3.5 h-3.5" />
              New Module
            </Button>
          )}
        </div>
      </div>

      {modulesList.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <FolderKanban className="w-8 h-8 mx-auto text-muted-foreground/60" />
            <p className="text-sm font-medium">No modules yet</p>
            <p className="text-xs text-muted-foreground">
              Create your first module to organize features, technical specs, and API documentation.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Modules Column */}
          <Card className="lg:col-span-3">
            <CardHeader className="py-3 px-4 border-b">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Modules ({modulesList.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
              {modulesList.map((mod) => {
                const count = featuresList.filter(
                  (f) => f.module_id === mod.id
                ).length;
                const isActive = mod.id === activeModuleId;
                return (
                  <div
                    key={mod.id}
                    className={cn(
                      'flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs cursor-pointer transition-colors group',
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'hover:bg-muted/60 text-foreground'
                    )}
                    onClick={() => {
                      setSelectedModuleId(mod.id);
                      setSelectedFeatureId(null);
                      resetDrafts();
                    }}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{mod.name}</p>
                      <p className="text-[10px] text-muted-foreground font-normal">
                        {count} {count === 1 ? 'feature' : 'features'}
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteModule(mod.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                        title="Delete module"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Features Column */}
          <Card className="lg:col-span-3">
            <CardHeader className="py-3 px-4 border-b flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Features ({moduleFeatures.length})
              </CardTitle>
              {canEdit && activeModuleId && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => setShowFeatureModal(true)}
                >
                  <Plus className="w-3 h-3" />
                  Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
              {moduleFeatures.length === 0 ? (
                <p className="text-xs text-muted-foreground italic p-3 text-center">
                  No features in this module.
                </p>
              ) : (
                moduleFeatures.map((feat) => {
                  const isActive = activeFeature?.id === feat.id;
                  const apiCount = apiDocsList.filter(
                    (d) => d.feature_id === feat.id
                  ).length;
                  return (
                    <div
                      key={feat.id}
                      onClick={() => {
                        setSelectedFeatureId(feat.id);
                        resetDrafts();
                      }}
                      className={cn(
                        'flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs cursor-pointer transition-colors group',
                        isActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'hover:bg-muted/60 text-foreground'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{feat.title}</span>
                          {feat.planned && (
                            <Pin className="w-3 h-3 text-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground font-normal">
                          {apiCount} APIs
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteFeature(feat.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                          title="Delete feature"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Feature 3-Tab Detail Panel */}
          <Card className="lg:col-span-6">
            {!activeFeature ? (
              <CardContent className="py-16 text-center text-xs text-muted-foreground">
                Select or create a feature to manage its overview, frontend/backend technical docs, and API endpoints.
              </CardContent>
            ) : (
              <>
                <CardHeader className="py-3 px-4 border-b flex flex-row items-center justify-between gap-2 space-y-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-sm truncate">
                        {activeFeature.title}
                      </CardTitle>
                      {activeFeature.planned && (
                        <Badge
                          variant="outline"
                          className="text-[10px] gap-1 bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300"
                        >
                          <Pin className="w-2.5 h-2.5" />
                          Planned
                        </Badge>
                      )}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleTogglePlanned}
                        className="h-7 text-xs gap-1"
                      >
                        <Pin className="w-3 h-3" />
                        {activeFeature.planned ? 'Unmark Planned' : 'Mark Planned'}
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveFeatureDocs}
                        disabled={isUpdatingFeature}
                        className={cn(successBtnStyles, 'h-7 text-xs')}
                      >
                        {isUpdatingFeature && (
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        )}
                        Save Docs
                      </Button>
                    </div>
                  )}
                </CardHeader>

                <CardContent className="p-4">
                  <Tabs defaultValue="info">
                    <TabsList className="mb-3">
                      <TabsTrigger value="info" className="text-xs">
                        Feature Info
                      </TabsTrigger>
                      <TabsTrigger value="tech" className="text-xs">
                        Tech Docs
                      </TabsTrigger>
                      <TabsTrigger value="api" className="text-xs">
                        API Docs ({featureApiDocs.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="info" className="space-y-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Description</Label>
                        <TextEditor
                          key={`desc-${activeFeature.id}`}
                          content={descDraft ?? activeFeature.description}
                          onChange={setDescDraft}
                          isEditable={canEdit}
                        />
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          Linked Tasks ({featureTasks.length})
                        </h4>
                        {featureTasks.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">
                            Link tasks to this feature from any task&apos;s detail sidebar.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {featureTasks.map((t) => (
                              <div
                                key={t.id}
                                className="flex items-center gap-2 p-2 rounded-md border text-xs bg-muted/20"
                              >
                                <IssueTypeIcon type={t.issue_type} />
                                {t.issue_key && (
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    {t.issue_key}
                                  </span>
                                )}
                                <span className="truncate font-medium">
                                  {t.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </TabsContent>

                    <TabsContent value="tech" className="space-y-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          Frontend Technical Document
                        </Label>
                        <TextEditor
                          key={`fe-${activeFeature.id}`}
                          content={frontendDraft ?? activeFeature.frontend_doc}
                          onChange={setFrontendDraft}
                          isEditable={canEdit}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          Backend Technical Document
                        </Label>
                        <TextEditor
                          key={`be-${activeFeature.id}`}
                          content={backendDraft ?? activeFeature.backend_doc}
                          onChange={setBackendDraft}
                          isEditable={canEdit}
                        />
                      </div>
                    </TabsContent>

                    <TabsContent value="api" className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5" />
                          API Endpoints for this feature
                        </span>
                        {canEdit && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => setShowApiModal(true)}
                          >
                            <Plus className="w-3 h-3" />
                            Add Endpoint
                          </Button>
                        )}
                      </div>

                      {featureApiDocs.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic py-4 text-center">
                          No API documentation added for this feature yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {featureApiDocs.map((api) => (
                            <div
                              key={api.id}
                              className="p-3 rounded-lg border bg-muted/10 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[10px] font-bold font-mono',
                                      API_METHOD_STYLES[api.method]
                                    )}
                                  >
                                    {api.method}
                                  </Badge>
                                  <span className="font-semibold truncate">
                                    {api.name}
                                  </span>
                                  {api.endpoint && (
                                    <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded">
                                      {api.endpoint}
                                    </code>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] gap-1"
                                  >
                                    {api.auth_required ? (
                                      <>
                                        <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                        Auth
                                      </>
                                    ) : (
                                      <>
                                        <ShieldOff className="w-3 h-3 text-muted-foreground" />
                                        Public
                                      </>
                                    )}
                                  </Badge>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => deleteApiDoc(api.id)}
                                      className="text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {api.description && (
                                <p className="text-muted-foreground">
                                  {api.description}
                                </p>
                              )}
                              {api.parameters && (
                                <div>
                                  <span className="text-[10px] uppercase font-semibold text-muted-foreground">
                                    Parameters
                                  </span>
                                  <pre className="mt-1 p-2 rounded bg-muted text-[11px] overflow-x-auto whitespace-pre-wrap">
                                    {api.parameters}
                                  </pre>
                                </div>
                              )}
                              {api.response && (
                                <div>
                                  <span className="text-[10px] uppercase font-semibold text-muted-foreground">
                                    Response
                                  </span>
                                  <pre className="mt-1 p-2 rounded bg-muted text-[11px] overflow-x-auto whitespace-pre-wrap">
                                    {api.response}
                                  </pre>
                                </div>
                              )}
                              {api.notes && (
                                <p className="text-[11px] italic text-muted-foreground">
                                  Note: {api.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      )}

      {/* New Module Dialog */}
      <Dialog open={showModuleModal} onOpenChange={setShowModuleModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Module</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Module Name *</Label>
              <Input
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                placeholder="e.g. Authentication, Billing, Orders"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={moduleDesc}
                onChange={(e) => setModuleDesc(e.target.value)}
                placeholder="Overview of this module..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className={secondaryBtnStyles}
                onClick={() => setShowModuleModal(false)}
              >
                Cancel
              </Button>
              <Button
                className={successBtnStyles}
                disabled={!moduleName.trim() || isCreatingModule}
                onClick={handleCreateModule}
              >
                {isCreatingModule && (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                )}
                Create Module
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Feature Dialog */}
      <Dialog open={showFeatureModal} onOpenChange={setShowFeatureModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Feature</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Feature Title *</Label>
              <Input
                value={featureTitle}
                onChange={(e) => setFeatureTitle(e.target.value)}
                placeholder="e.g. OAuth Google Sign-In"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={featureDesc}
                onChange={(e) => setFeatureDesc(e.target.value)}
                placeholder="Brief summary..."
              />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox
                checked={featurePlanned}
                onCheckedChange={(c) => setFeaturePlanned(!!c)}
              />
              <span>Mark as Planned (future idea)</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className={secondaryBtnStyles}
                onClick={() => setShowFeatureModal(false)}
              >
                Cancel
              </Button>
              <Button
                className={successBtnStyles}
                disabled={!featureTitle.trim() || isCreatingFeature}
                onClick={handleCreateFeature}
              >
                {isCreatingFeature && (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                )}
                Create Feature
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New API Doc Dialog */}
      <Dialog open={showApiModal} onOpenChange={setShowApiModal}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add API Endpoint Documentation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Name *</Label>
                <Input
                  value={apiName}
                  onChange={(e) => setApiName(e.target.value)}
                  placeholder="Create Order"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Method</Label>
                <select
                  value={apiMethod}
                  onChange={(e) => setApiMethod(e.target.value as ApiMethod)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as ApiMethod[]).map(
                    (m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Endpoint Path</Label>
              <Input
                value={apiEndpoint}
                onChange={(e) => setApiEndpoint(e.target.value)}
                placeholder="/api/v1/orders"
              />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox
                checked={apiAuth}
                onCheckedChange={(c) => setApiAuth(!!c)}
              />
              <span>Requires Authorization</span>
            </label>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={apiDesc}
                onChange={(e) => setApiDesc(e.target.value)}
                className="min-h-[60px] text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Parameters / Request Body</Label>
              <Textarea
                value={apiParams}
                onChange={(e) => setApiParams(e.target.value)}
                placeholder='{ "items": [...] }'
                className="min-h-[70px] font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Response Example</Label>
              <Textarea
                value={apiResponse}
                onChange={(e) => setApiResponse(e.target.value)}
                placeholder='{ "id": "ord_123", "status": "ok" }'
                className="min-h-[70px] font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes (optional)</Label>
              <Input
                value={apiNotes}
                onChange={(e) => setApiNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className={secondaryBtnStyles}
                onClick={() => setShowApiModal(false)}
              >
                Cancel
              </Button>
              <Button
                className={successBtnStyles}
                disabled={!apiName.trim() || isCreatingApiDoc}
                onClick={handleCreateApiDoc}
              >
                {isCreatingApiDoc && (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                )}
                Save Endpoint
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
