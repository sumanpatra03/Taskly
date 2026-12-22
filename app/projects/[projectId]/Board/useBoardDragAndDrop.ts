import { toast } from '@/components/ui/use-toast';
import { useActivityQueries } from '@/hooks/useActivityQueries';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { canMoveTask, moveTaskDown, moveTaskUp } from '@/utils/move-task';
import { tasks as tasksUtils } from '@/utils/tasks';
import { shouldPromoteToBug } from '@/lib/pms-helpers';
import {
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useState } from 'react';

type SetTasksFunction = React.Dispatch<
  React.SetStateAction<ITaskWithOptions[]>
>;

interface DragTaskContext {
  tasks: ITaskWithOptions[];
  setTasks: SetTasksFunction;
  activeId: string | number;
  overId: string | number;
  overColumnId: string | null;
  active: any;
  over: any;
  overPosition: number;
  activePosition: number;
}

export const useBoardDragAndDrop = () => {
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<ITaskWithOptions | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const { user } = useCurrentUser();
  const { createActivity } = useActivityQueries(activeTask?.id as string);

  const pointerSensor = useSensor(PointerSensor, {
    activationConstraint: {
      distance: 10,
    },
  });

  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: {
      distance: 10,
    },
  });

  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: {
      delay: 250,
      tolerance: 5,
    },
  });

  const sensors = useSensors(pointerSensor, mouseSensor, touchSensor);

  // Set the active task when dragging starts
  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === 'task') {
      setActiveTask(event.active.data.current?.task);
      return;
    }
  };
  //get position for priority item drag
  const getPriorityTaskPositionOnNonEmptyColumn = (
    tasks: ITaskWithOptions[],
    active: any
  ) => {
    const columnTasks = tasks.filter((task) => task.status_id === overColumnId);

    if (columnTasks.some((item) => item.priority)) {
      const tasksWithHigherPriority = columnTasks.filter(
        (task) =>
          (task.priority?.order ?? 0) >
          (active.data.current?.task.priority?.order ?? 0)
      );

      const tasksWithLowerPriority = columnTasks.filter(
        (task) =>
          task.priority?.order === active.data.current?.task.priority?.order - 1
      );

      const tasksWithSamePriority = columnTasks.filter(
        (task) =>
          task.priority?.order === active.data.current?.task.priority?.order
      );

      if (tasksWithSamePriority.length > 0) {
        const lastTaskWithSamePriority =
          tasksWithSamePriority[tasksWithSamePriority.length - 1];

        const index = columnTasks.findIndex(
          (task) => task.id === lastTaskWithSamePriority?.id
        );

        return moveTaskDown(
          index,
          lastTaskWithSamePriority?.id ?? '',
          overColumnId ?? '',
          tasks
        );
      } else if (tasksWithHigherPriority.length > 0) {
        const lastTaskWithHigherPriority =
          tasksWithHigherPriority[tasksWithHigherPriority.length - 1];
        const index = columnTasks.findIndex(
          (task) => task.id === lastTaskWithHigherPriority?.id
        );
        return moveTaskDown(
          index,
          lastTaskWithHigherPriority?.id ?? '',
          overColumnId ?? '',
          tasks
        );
      } else if (tasksWithLowerPriority.length > 0) {
        const targetTaskWithLowerPriority = tasksWithLowerPriority[0];
        const index = columnTasks.findIndex(
          (task) => task.id === targetTaskWithLowerPriority?.id
        );
        return moveTaskUp(
          index,
          targetTaskWithLowerPriority?.id ?? '',
          overColumnId ?? '',
          tasks
        );
      } else {
        return (columnTasks[0]?.statusPosition ?? 0) + 100;
      }
    } else {
      return (columnTasks[0]?.statusPosition ?? 0) + 100;
    }
    // ---------------------------
  };

  const getStatusMoveActivity = (
    userId: string,
    fromStatusId: string,
    toStatusId: string
  ): TaskActivity => {
    return [
      { type: 'user', id: userId },
      'moved this from',
      { type: 'status', id: fromStatusId },
      'to',
      { type: 'status', id: toStatusId },
      'on',
      { type: 'date', value: new Date().toISOString() },
    ];
  };

  // Handle task movement within the same column
  const handleSameColumnDrag = async (context: DragTaskContext) => {
    const {
      tasks,
      setTasks,
      activeId,
      overId,
      overColumnId,
      active,
      over,
      overPosition,
      activePosition,
    } = context;

    // Check priority constraints
    const overTask: ITaskWithOptions = over.data.current?.task;
    const activeTask: ITaskWithOptions = active.data.current?.task;
    if (!canMoveTask(overTask, activeTask)) {
      setOverColumnId(null);
      return;
    }

    // Calculate new position based on movement direction
    const newStatusPosition =
      activePosition > overPosition
        ? moveTaskUp(overPosition, overId as string, overColumnId ?? '', tasks)
        : moveTaskDown(
            overPosition,
            overId as string,
            overColumnId ?? '',
            tasks
          );

    const previousTasks = tasks;
    const newTasks = tasks.map((item) =>
      item.id === activeId
        ? { ...item, statusPosition: newStatusPosition }
        : item
    );
    setTasks(newTasks);
    setOverColumnId(null);

    try {
      await tasksUtils.board.updatePosition(
        activeId as string,
        newStatusPosition as number
      );
      if (activeColumnId && overColumnId && activeColumnId !== overColumnId) {
        await createActivity({
          task_id: activeId as string,
          user_id: user?.id as string,
          content: getStatusMoveActivity(
            user?.id as string,
            activeColumnId,
            overColumnId
          ),
        });
      }
    } catch {
      setTasks(previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move task. Please try again.',
      });
    }
  };

  // Handle task movement between different columns with priority considerations
  const handleDifferentColumnDrag = async (context: DragTaskContext) => {
    const { tasks, setTasks, activeId, overColumnId, active, over } = context;
    let newStatusPosition;

    const columnTasks = tasks.filter((task) => task.status_id === overColumnId);
    const activePriority = active.data.current?.task.priority;
    const overPriority = over.data.current?.task.priority;

    // Case 1: Moving non-priority task to priority section
    if (!activePriority && overPriority) {
      newStatusPosition = handleNonPriorityToPriorityMove(
        columnTasks,
        overColumnId,
        tasks
      );
    }
    // Case 2: Moving priority task to non-priority section
    else if (activePriority && !overPriority) {
      newStatusPosition = getPriorityTaskPositionOnNonEmptyColumn(
        tasks,
        active
      );
    }
    // Case 3: Moving between different priority levels
    else if (activePriority?.order > overPriority?.order) {
      newStatusPosition = handlePriorityLevelMove(
        columnTasks,
        active,
        overColumnId,
        tasks
      );
    }
    // Case 4: Default position based on cursor location
    else {
      newStatusPosition = handleDefaultPositionMove(context);
    }

    const previousTasks = tasks;
    const newTasks = tasks.map((item) =>
      item.id === activeId
        ? {
            ...item,
            statusPosition: newStatusPosition,
            status_id: overColumnId as string,
          }
        : item
    );
    setTasks(newTasks);
    setOverColumnId(null);

    try {
      await tasksUtils.board.moveTask(
        activeId as string,
        overColumnId as string,
        newStatusPosition as number
      );

      // create activity
      await createActivity({
        task_id: activeId as string,
        user_id: user?.id as string,
        content: getStatusMoveActivity(
          user?.id as string,
          activeColumnId as string,
          overColumnId as string
        ),
      });
    } catch {
      setTasks(previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move task. Please try again.',
      });
    }
  };

  // Handle task movement to an empty column
  const handleEmptyColumnDrag = async (context: DragTaskContext) => {
    const { tasks, setTasks, active, activeId, overId, overColumnId } = context;

    const previousTasks = tasks;
    const newTasks = tasks.map((item) =>
      item.id === activeId
        ? {
            ...item,
            statusPosition: 10000,
            status_id: overColumnId as string,
          }
        : item
    );
    setTasks(newTasks);
    setOverColumnId(null);

    try {
      await tasksUtils.board.moveTask(
        activeId as string,
        overColumnId ?? '',
        10000
      );
      // create activity
      await createActivity({
        task_id: activeId as string,
        user_id: user?.id as string,
        content: getStatusMoveActivity(
          user?.id as string,
          activeColumnId as string,
          overColumnId as string
        ),
      });
    } catch {
      setTasks(previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move task. Please try again.',
      });
    }
  };

  // Helper functions for different movement scenarios
  const handleNonPriorityToPriorityMove = (
    columnTasks: ITaskWithOptions[],
    overColumnId: string | null,
    tasks: ITaskWithOptions[]
  ) => {
    const firstNonPriorityTask = columnTasks.find((task) => !task.priority);
    const firstNonPriorityTaskIndex = columnTasks.findIndex(
      (task) => task.id === firstNonPriorityTask?.id
    );

    if (firstNonPriorityTask) {
      return moveTaskUp(
        firstNonPriorityTaskIndex,
        firstNonPriorityTask?.id ?? '',
        overColumnId ?? '',
        tasks
      );
    } else {
      const lastTaskIndex = columnTasks.length - 1;
      return moveTaskDown(
        lastTaskIndex,
        columnTasks[lastTaskIndex].id ?? '',
        overColumnId ?? '',
        tasks
      );
    }
  };

  const handlePriorityLevelMove = (
    columnTasks: ITaskWithOptions[],
    active: any,
    overColumnId: string | null,
    tasks: ITaskWithOptions[]
  ) => {
    const tasksWithLowerPriority = columnTasks.filter(
      (task) =>
        task.priority?.order === active.data.current?.task.priority?.order - 1
    );
    const firstTaskWithLowerPriority = tasksWithLowerPriority[0];
    if (!firstTaskWithLowerPriority) {
      return (columnTasks[0]?.statusPosition ?? 10000) + 100;
    }
    const firstTaskWithLowerPriorityIndex = columnTasks.findIndex(
      (task) => task.id === firstTaskWithLowerPriority.id
    );

    return moveTaskUp(
      firstTaskWithLowerPriorityIndex,
      firstTaskWithLowerPriority.id ?? '',
      overColumnId ?? '',
      tasks
    );
  };

  const handleDefaultPositionMove = (context: DragTaskContext) => {
    const { active, over, overPosition, overColumnId, overId, tasks } = context;
    const activeRect = active.rect.current.translated;
    const overRect = over.rect;
    const activeMidY = (activeRect?.top ?? 0) + (activeRect?.height ?? 0) / 2;
    const overMidY = (overRect?.top ?? 0) + (overRect?.height ?? 0) / 2;

    return activeMidY < overMidY
      ? moveTaskUp(overPosition, overId as string, overColumnId ?? '', tasks)
      : moveTaskDown(overPosition, overId as string, overColumnId ?? '', tasks);
  };

  const handleNonPriorityColumnDrag = async (context: DragTaskContext) => {
    const { tasks, setTasks, activeId, overColumnId } = context;
    const columnTasks = tasks.filter((task) => task.status_id === overColumnId);
    if (columnTasks.length === 0) {
      return handleEmptyColumnDrag(context);
    }

    const lastTaskIndex = columnTasks.length - 1;
    const lastTaskId = columnTasks[lastTaskIndex].id;
    const newStatusPosition = moveTaskDown(
      lastTaskIndex,
      lastTaskId ?? '',
      overColumnId ?? '',
      tasks
    );

    const previousTasks = tasks;
    const newTasks = tasks.map((item) =>
      item.id === activeId
        ? {
            ...item,
            statusPosition: newStatusPosition,
            status_id: overColumnId as string,
          }
        : item
    );
    setTasks(newTasks);
    setOverColumnId(null);

    try {
      await tasksUtils.board.moveTask(
        activeId as string,
        overColumnId as string,
        newStatusPosition ?? 0
      );

      // create activity
      await createActivity({
        task_id: activeId as string,
        user_id: user?.id as string,
        content: getStatusMoveActivity(
          user?.id as string,
          activeColumnId as string,
          overColumnId as string
        ),
      });
    } catch {
      setTasks(previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move task. Please try again.',
      });
    }
  };

  const handlePriorityColumnDrag = async (context: DragTaskContext) => {
    const { tasks, setTasks, activeId, overColumnId, active } = context;

    const newStatusPosition = getPriorityTaskPositionOnNonEmptyColumn(
      tasks,
      active
    );

    const previousTasks = tasks;
    const newTasks = tasks.map((item) =>
      item.id === activeId
        ? {
            ...item,
            statusPosition: newStatusPosition,
            status_id: overColumnId as string,
          }
        : item
    );
    setTasks(newTasks);
    setOverColumnId(null);

    try {
      await tasksUtils.board.moveTask(
        activeId as string,
        overColumnId as string,
        newStatusPosition ?? 0
      );

      // create activity
      await createActivity({
        task_id: activeId as string,
        user_id: user?.id as string,
        content: getStatusMoveActivity(
          user?.id as string,
          activeColumnId as string,
          overColumnId as string
        ),
      });
    } catch {
      setTasks(previousTasks);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to move task. Please try again.',
      });
    }
  };

  const handleDragCancel = () => {
    setActiveTask(null);
    setOverColumnId(null);
  };

  const maybePromoteToBug = async (
    taskId: string,
    targetStatusId: string | null,
    activeTaskItem: ITaskWithOptions | undefined,
    setTasks: SetTasksFunction,
    statuses?: IStatus[]
  ) => {
    if (!targetStatusId || !statuses || !activeTaskItem) return;
    if (activeTaskItem.issue_type === 'bug') return;
    const targetStatus = statuses.find((s) => s.id === targetStatusId);
    if (!shouldPromoteToBug(targetStatus?.label)) return;
    try {
      await tasksUtils.details.update(taskId, { issue_type: 'bug' });
      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId ? { ...item, issue_type: 'bug' } : item
        )
      );
      toast({
        title: 'Auto-promoted to Bug',
        description: `Moved to "${targetStatus?.label}" — issue type updated to Bug.`,
      });
    } catch {
      // Non-blocking secondary update
    }
  };

  const handleDragEnd = async (
    event: DragEndEvent,
    tasks: ITaskWithOptions[],
    setTasks: SetTasksFunction,
    statuses?: IStatus[]
  ) => {
    const { active, over } = event;
    setActiveTask(null);

    // Early return if invalid drag
    if (
      !over ||
      active.data.current?.type !== 'task' ||
      active.id === over.id
    ) {
      setOverColumnId(null);
      return;
    }

    const targetColumnId =
      over.data.current?.type === 'column'
        ? (over.id as string)
        : overColumnId || (over.data.current?.task?.status_id as string) || null;
    const sourceColumnId = active.data.current?.task?.status_id as string | undefined;

    const context: DragTaskContext = {
      tasks,
      setTasks,
      activeId: active.id,
      overId: over.id,
      overColumnId: targetColumnId,
      active,
      over,
      overPosition: event.over?.data?.current?.position,
      activePosition: event.active?.data?.current?.position,
    };

    // Handle different drag scenarios
    if (over.data.current?.type === 'task') {
      const isSameColumn =
        over.data.current?.task.status_id ===
        active.data.current?.task.status_id;

      if (isSameColumn) {
        await handleSameColumnDrag(context);
      } else {
        await handleDifferentColumnDrag(context);
      }
    } else if (over.data.current?.type === 'column') {
      const columnTasks = tasks.filter(
        (task) => task.status_id === targetColumnId
      );

      if (columnTasks.length === 0) {
        await handleEmptyColumnDrag(context);
      } else if (!active.data.current?.task.priority) {
        await handleNonPriorityColumnDrag(context);
      } else {
        await handlePriorityColumnDrag(context);
      }
    }

    if (targetColumnId && sourceColumnId !== targetColumnId) {
      await maybePromoteToBug(
        active.id as string,
        targetColumnId,
        active.data.current?.task as ITaskWithOptions | undefined,
        setTasks,
        statuses
      );
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || active.data.current?.type !== 'task')
      return;

    const isOverTask = over.data.current?.type === 'task';
    const isOverEmptyColumnArea = over.data.current?.type === 'column';

    if (isOverTask) {
      const isSameColumn =
        over.data.current?.task.status_id ===
        active.data.current?.task.status_id;

      setOverColumnId(
        isSameColumn
          ? active.data.current?.task.status_id
          : over.data.current?.task.status_id
      );
      setActiveColumnId(active.data.current?.task.status_id as string);
    } else if (isOverEmptyColumnArea) {
      setOverColumnId(over.id as string);
      setActiveColumnId(active.data.current?.task.status_id as string);
    }
  };

  return {
    overColumnId,
    activeTask,
    isUpdating,
    sensors,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragCancel,
  };
};
