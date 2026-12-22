'use client';

import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  Clock,
  Ellipsis,
  Kanban,
  Layers,
  LineChart,
  ListTodo,
  Settings,
  Table2,
} from 'lucide-react';
import Link from 'next/link';
import { Board } from './Board';
import { Backlog } from './Backlog';
import { TaskListView } from './List';
import { TimelineView } from './Timeline';
import { ModulesView } from './Modules';
import { QAView } from './QA';
import { TimeTeamView } from './Time';
import { KnowledgeBaseView } from './Docs';
import { useProjectAccess } from '@/hooks/useProjectAccess';
import { useSprintQueries } from '@/hooks/useSprintQueries';
import { ProjectAction } from '@/consts';
import { cn } from '@/lib/utils';

interface ProjectDetailsProps {
  projectName: string;
  projectId: string;
  statuses: IStatus[];
}

type ProjectView =
  | 'board'
  | 'backlog'
  | 'list'
  | 'timeline'
  | 'modules'
  | 'qa'
  | 'time'
  | 'docs';

export const ProjectDetails = ({
  projectName,
  projectId,
  statuses,
}: ProjectDetailsProps) => {
  const { can } = useProjectAccess({ projectId });
  const { activeSprint } = useSprintQueries(projectId);
  const [activeView, setActiveView] = useState<ProjectView>('board');

  const views: { id: ProjectView; label: string; icon: React.ReactNode; showDot?: boolean }[] = [
    {
      id: 'board',
      label: 'Board',
      icon: <Kanban className="w-3.5 h-3.5" />,
      showDot: !!activeSprint,
    },
    {
      id: 'backlog',
      label: 'Backlog',
      icon: <ListTodo className="w-3.5 h-3.5" />,
    },
    {
      id: 'list',
      label: 'List',
      icon: <Table2 className="w-3.5 h-3.5" />,
    },
    {
      id: 'timeline',
      label: 'Timeline',
      icon: <CalendarRange className="w-3.5 h-3.5" />,
    },
    {
      id: 'modules',
      label: 'Modules',
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      id: 'qa',
      label: 'QA',
      icon: <ClipboardCheck className="w-3.5 h-3.5" />,
    },
    {
      id: 'time',
      label: 'Time & Team',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    {
      id: 'docs',
      label: 'Docs',
      icon: <BookOpen className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="w-full overflow-x-auto px-2 h-[calc(100vh-65px)]">
      <div className="w-full flex justify-between items-center gap-4 bg-white dark:bg-gray-950 border py-3 px-4 sm:px-8 h-[60px]">
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <h1
            title={projectName}
            className="text-lg sm:text-xl font-semibold text-gray-800 dark:text-gray-200 truncate"
          >
            {projectName}
          </h1>

          {/* Jira-style Board / Backlog / List / Timeline View Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-border/60 shrink-0 overflow-x-auto">
            {views.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveView(view.id)}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap',
                  activeView === view.id
                    ? 'bg-white dark:bg-gray-950 text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {view.icon}
                <span>{view.label}</span>
                {view.showDot && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                    title={`Active: ${activeSprint?.name}`}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {can(ProjectAction.VIEW_SETTINGS) && (
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/projects/${projectId}/insights`}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>Insights</span>
            </Link>
            <Link
              href={`/projects/${projectId}/settings`}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger className="sm:hidden focus:outline-none focus:ring-0">
                <Ellipsis className="text-gray-600 dark:text-gray-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-44">
                <Link href={`/projects/${projectId}/settings`}>
                  <DropdownMenuItem className="text-gray-600 dark:text-gray-400">
                    <Settings className="w-3 h-3 mr-2" />
                    <span className="text-xs">Settings</span>
                  </DropdownMenuItem>
                </Link>

                <Link href={`/projects/${projectId}/insights`}>
                  <DropdownMenuItem className="text-gray-600 dark:text-gray-400">
                    <LineChart className="w-3 h-3 mr-2" />
                    <span className="text-xs">Insights</span>
                  </DropdownMenuItem>
                </Link>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <div className="h-[calc(100vh-130px)] overflow-y-auto">
        {activeView === 'board' && (
          <Board
            projectId={projectId}
            projectName={projectName}
            statuses={statuses}
            onSwitchToBacklog={() => setActiveView('backlog')}
          />
        )}
        {activeView === 'backlog' && (
          <Backlog
            projectId={projectId}
            projectName={projectName}
            statuses={statuses}
          />
        )}
        {activeView === 'list' && (
          <TaskListView
            projectId={projectId}
            projectName={projectName}
            statuses={statuses}
          />
        )}
        {activeView === 'timeline' && (
          <TimelineView
            projectId={projectId}
            projectName={projectName}
            statuses={statuses}
          />
        )}
        {activeView === 'modules' && <ModulesView projectId={projectId} />}
        {activeView === 'qa' && <QAView projectId={projectId} />}
        {activeView === 'time' && (
          <TimeTeamView projectId={projectId} statuses={statuses} />
        )}
        {activeView === 'docs' && <KnowledgeBaseView projectId={projectId} />}
      </div>
    </div>
  );
};
