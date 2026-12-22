'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Globe,
  Loader2,
  Paperclip,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { useKnowledgeBaseQueries } from '@/hooks/usePmsQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { isMissingSchemaError } from '@/lib/pms-helpers';
import TextEditor from '@/components/TextEditor';
import { PageLoader } from '@/components/PageLoader';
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
import { useToast } from '@/components/ui/use-toast';
import { secondaryBtnStyles, successBtnStyles } from '@/app/commonStyles';
import { cn } from '@/lib/utils';

interface DocsViewProps {
  projectId?: string;
}

export const KnowledgeBaseView = ({ projectId }: DocsViewProps) => {
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const {
    docsList,
    isLoadingDocs,
    createDoc,
    isCreatingDoc,
    updateDoc,
    isUpdatingDoc,
    deleteDoc,
  } = useKnowledgeBaseQueries(projectId);

  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState<string | null>(null);

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isGlobal, setIsGlobal] = useState(!projectId);
  const [attName, setAttName] = useState('');
  const [attUrl, setAttUrl] = useState('');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const d of docsList) {
      for (const t of d.tags || []) set.add(t);
    }
    return Array.from(set).sort();
  }, [docsList]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docsList.filter((d) => {
      if (selectedTag && !(d.tags || []).includes(selectedTag)) return false;
      if (q) {
        const hit =
          d.title.toLowerCase().includes(q) ||
          `kb-${d.kb_number || ''}`.includes(q) ||
          (d.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [docsList, search, selectedTag]);

  const activeDoc = useMemo(() => {
    if (selectedDocId) {
      const found = filteredDocs.find((d) => d.id === selectedDocId);
      if (found) return found;
    }
    return filteredDocs[0] || null;
  }, [filteredDocs, selectedDocId]);

  const handleCreate = async () => {
    if (!title.trim()) return;
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const attachments: IAttachmentItem[] = attUrl.trim()
        ? [
            {
              id: crypto.randomUUID(),
              name: attName.trim() || attUrl.trim(),
              url: attUrl.trim(),
              uploaded_at: new Date().toISOString(),
            },
          ]
        : [];
      const created = await createDoc({
        project_id: isGlobal ? null : projectId || null,
        title: title.trim(),
        description,
        tags,
        attachments,
        created_by: user?.id || null,
      });
      setSelectedDocId(created.id);
      setDescDraft(null);
      setTitle('');
      setDescription('');
      setTagsInput('');
      setAttName('');
      setAttUrl('');
      setShowCreateModal(false);
      toast({ title: 'Knowledge Base article created' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to create article',
        description: isMissingSchemaError(err)
          ? 'Run supabase_pms_features_migration.sql in Supabase first.'
          : undefined,
      });
    }
  };

  const handleSaveContent = async () => {
    if (!activeDoc || descDraft === null) return;
    try {
      await updateDoc({
        id: activeDoc.id,
        updates: { description: descDraft },
      });
      setDescDraft(null);
      toast({ title: 'Article saved' });
    } catch {
      toast({ variant: 'destructive', title: 'Failed to save article' });
    }
  };

  if (isLoadingDocs) {
    return <PageLoader label="Loading knowledge base..." />;
  }

  return (
    <div className="py-4 px-2 sm:px-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            Knowledge Base
          </h2>
          <p className="text-xs text-muted-foreground">
            {projectId
              ? 'Project documentation plus global articles visible to everyone.'
              : 'All accessible project and organization-wide documentation.'}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setIsGlobal(!projectId);
            setShowCreateModal(true);
          }}
          className={cn(successBtnStyles, 'h-8 text-xs gap-1.5')}
        >
          <Plus className="w-3.5 h-3.5" />
          New Article
        </Button>
      </div>

      {/* Search & Tag Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-60">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search KB ID, title, or tag..."
            className="h-8 pl-8 text-xs bg-white dark:bg-gray-950"
          />
        </div>
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant={selectedTag === null ? 'default' : 'outline'}
              className="h-7 text-[11px]"
              onClick={() => setSelectedTag(null)}
            >
              All
            </Button>
            {allTags.map((tag) => (
              <Button
                key={tag}
                size="sm"
                variant={selectedTag === tag ? 'default' : 'outline'}
                className="h-7 text-[11px] gap-1"
                onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
              >
                <Tag className="w-3 h-3" />
                {tag}
              </Button>
            ))}
          </div>
        )}
      </div>

      {filteredDocs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <BookOpen className="w-8 h-8 mx-auto text-muted-foreground/60" />
            <p className="text-sm font-medium">No articles found</p>
            <p className="text-xs text-muted-foreground">
              Document setup guides, architecture notes, and SOPs here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-4">
            <CardHeader className="py-3 px-4 border-b">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Articles ({filteredDocs.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
              {filteredDocs.map((doc) => {
                const isActive = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => {
                      setSelectedDocId(doc.id);
                      setDescDraft(null);
                    }}
                    className={cn(
                      'p-2.5 rounded-md text-xs cursor-pointer transition-colors space-y-1',
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'hover:bg-muted/60'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        KB-{doc.kb_number || '?'}
                      </span>
                      {!doc.project_id && (
                        <Badge variant="outline" className="text-[9px] gap-1 py-0">
                          <Globe className="w-2.5 h-2.5" />
                          Global
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold line-clamp-1">{doc.title}</p>
                    {doc.tags && doc.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {doc.tags.map((t) => (
                          <Badge
                            key={t}
                            variant="secondary"
                            className="text-[9px] px-1.5 py-0"
                          >
                            {t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            {activeDoc && (
              <>
                <CardHeader className="py-3 px-4 border-b flex flex-row items-start justify-between gap-2 space-y-0">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        KB-{activeDoc.kb_number || '?'}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {activeDoc.project?.name || 'Global (All users)'}
                      </span>
                    </div>
                    <CardTitle className="text-base">{activeDoc.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {descDraft !== null && (
                      <Button
                        size="sm"
                        disabled={isUpdatingDoc}
                        onClick={handleSaveContent}
                        className={cn(successBtnStyles, 'h-7 text-xs')}
                      >
                        {isUpdatingDoc && (
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        )}
                        Save
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteDoc(activeDoc.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <TextEditor
                    key={activeDoc.id}
                    content={descDraft ?? activeDoc.description}
                    onChange={setDescDraft}
                    isEditable
                  />
                  {activeDoc.attachments && activeDoc.attachments.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Attachments
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {activeDoc.attachments.map((att) => (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline bg-muted/40 border rounded px-2.5 py-1"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{att.name}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Create Article Dialog */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Knowledge Base Article</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Title *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Local Environment Setup Guide"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tags (comma-separated)</Label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="onboarding, deployment, api"
              />
            </div>
            {projectId && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={isGlobal}
                  onCheckedChange={(c) => setIsGlobal(!!c)}
                />
                <span>Make global (visible across all projects)</span>
              </label>
            )}
            <div className="space-y-1">
              <Label className="text-xs">Content</Label>
              <TextEditor
                content={description}
                onChange={setDescription}
                isEditable
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Attachment Label (optional)</Label>
                <Input
                  value={attName}
                  onChange={(e) => setAttName(e.target.value)}
                  placeholder="Architecture Diagram"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Attachment URL (optional)</Label>
                <Input
                  value={attUrl}
                  onChange={(e) => setAttUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className={secondaryBtnStyles}
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </Button>
              <Button
                className={successBtnStyles}
                disabled={!title.trim() || isCreatingDoc}
                onClick={handleCreate}
              >
                {isCreatingDoc && (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                )}
                Create Article
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
