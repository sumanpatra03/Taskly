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

interface CloseProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export const CloseProjectDialog = ({
  open,
  onOpenChange,
  onConfirm,
  isLoading = false,
}: CloseProjectDialogProps) => (
  <Dialog open={open} onOpenChange={(v) => !isLoading && onOpenChange(v)}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Close Project</DialogTitle>
        <DialogDescription>
          Are you sure you want to close this project? You can reopen it later
          from the closed projects tab.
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
        <Button variant="destructive" onClick={onConfirm} disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isLoading ? 'Closing...' : 'Close Project'}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
