import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface ReopenProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export const ReopenProjectDialog = ({
  open,
  onOpenChange,
  onConfirm,
  isLoading = false,
}: ReopenProjectDialogProps) => (
  <Dialog open={open} onOpenChange={(v) => !isLoading && onOpenChange(v)}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Reopen Project</DialogTitle>
        <DialogDescription>
          Are you sure you want to reopen this project? It will be moved back to
          active projects.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button onClick={onConfirm} disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isLoading ? 'Reopening...' : 'Reopen Project'}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
