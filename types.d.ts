type Role = 'read' | 'write' | 'admin' | 'owner';
type InvitationStatus = 'invited' | 'accepted' | 'declined' | 'expired';

type ChartLayout =
  | 'bar'
  | 'column'
  | 'line'
  | 'stacked-area'
  | 'stacked-bar'
  | 'stacked-column';

type CustomField = 'status' | 'label' | 'size' | 'priority';

interface IUserLink {
  id: string;
  label: string;
  url: string;
}

interface IUser {
  id: string;
  email: string;
  name: string;
  description: string;
  avatar: string;
  created_at: Date;
  updated_at: Date;
  links: IUserLink[];
  provider: 'google' | 'github' | 'email';
}

interface IProject {
  id: string;
  name: string;
  description: string;
  readme: string;
  project_key?: string | null;
  issue_counter?: number;
  start_date?: string | null;
  end_date?: string | null;
  environment?: string | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  closed: boolean;
}

interface IProjectWithStats extends IProject {
  tasks?: {
    id: string;
    status_id: string;
    statuses: {
      label: string;
    } | null;
  }[];
  project_members?: {
    user_id: string;
    users: {
      id: string;
      name: string;
      avatar: string;
    } | null;
  }[];
}

interface IProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: Role;
  invitationStatus: InvitationStatus;
  invited_at: Date;
  joined_at?: Date;
}

interface IField {
  id: string;
  label: string;
  description: string;
  color: string;
  created_at?: Date;
  updated_at?: Date;
  project_id?: string;
}

interface IStatus extends IField {
  order: number;
  limit: number;
}

interface ILabel extends IField {}
interface IPriority extends IField {
  order: number;
}
interface ISize extends IField {
  order: number;
}

type SprintStatus = 'planned' | 'active' | 'completed';

interface ISprint {
  id: string;
  project_id: string;
  name: string;
  goal?: string | null;
  status: SprintStatus;
  start_date?: string | null;
  end_date?: string | null;
  completed_at?: string | null;
  created_at?: Date | string;
  updated_at?: Date | string;
}

type IssueType = 'epic' | 'story' | 'task' | 'bug';
type TaskLinkType = 'blocks' | 'relates_to' | 'duplicates';

interface ITaskLink {
  id: string;
  source_task_id: string;
  target_task_id: string;
  link_type: TaskLinkType;
  created_by?: string | null;
  created_at?: Date | string;
}

interface ITask {
  id: string;
  project_id: string;
  status_id: string;
  sprint_id?: string | null;
  issue_number?: number | null;
  issue_key?: string | null;
  issue_type?: IssueType;
  parent_task_id?: string | null;
  module_id?: string | null;
  feature_id?: string | null;
  api_or_db?: string | null;
  title: string;
  description: string;
  labels: string[];
  priority: string | null;
  size: string | null;
  startDate: Date | null;
  endDate: Date | null;
  actual_start_date?: Date | string | null;
  actual_end_date?: Date | string | null;
  created_at: Date;
  updated_at: Date;
  created_by: string;
  statusPosition: number;
  assignees?: string[];
  story_points?: number | null;
}

interface ISubtask {
  id: string;
  task_id: string;
  title: string;
  completed: boolean;
  position: number;
  created_at: Date;
  updated_at: Date;
}

interface IComment {
  id: string;
  content: string;
  user_id: string;
  task_id: string;
  created_at: Date;
  updated_at: Date;
}

interface CommentResponse extends Omit<IComment, 'user_id'> {
  user: Partial<IUser>;
}

type ActivityType = 'status' | 'label' | 'labels' | 'date' | 'user' | 'users';
type ActivityPayload = 'id' | 'value' | 'ids';

type ActivityObject =
  | { type: 'status'; id: string }
  | { type: 'label'; id: string }
  | { type: 'labels'; ids: string[] }
  | { type: 'date'; value: string }
  | { type: 'user'; id: string }
  | { type: 'users'; ids: string[] };

type TaskActivity = (string | ActivityObject)[];

interface IActivity {
  id: string;
  created_at: Date;
  content: TaskActivity;
  user_id: string;
  task_id: string;
  updated_at: Date;
}

interface ActivityResponse extends Omit<IActivity, 'user_id'> {
  user: Partial<IUser>;
}

type TimelineType = 'activity' | 'comment';
interface ITimeline {
  id: string;
  created_at: Date;
  type: TimelineType;
  value: ActivityResponse | CommentResponse;
}

type CustomFieldDBTableName = 'statuses' | 'labels' | 'priorities' | 'sizes';

// ------------------------------
interface ICustomFieldData {
  id: string;
  label?: string;
  color?: string;
  description?: string;
}

// tables ----------------
//  - users
//  - projects
//  - project_members
//  - statuses
//  - labels
//  - priorities
//  - sizes
//  - tasks
//  - comments
//  - activities

type ProjectWithOptions = {
  name: string;
  description: string;
  readme: string;
  statuses?: Omit<IStatus, 'created_at' | 'updated_at'>[];
  labels?: Omit<ILabel, 'created_at' | 'updated_at'>[];
  priorities?: Omit<IPriority, 'created_at' | 'updated_at'>[];
  sizes?: Omit<ISize, 'created_at' | 'updated_at'>[];
};

interface MemberWithUser extends IProjectMember {
  user: Pick<IUser, 'id' | 'name' | 'email' | 'avatar'>;
}

interface ITaskWithOptions extends Partial<ITask> {
  story_points?: number | null;
  creator?: {
    id: string;
    name: string;
    avatar: string;
    description: string;
    links: IUserLink[];
  };
  labels?: {
    id: string;
    label: string;
    color: string;
  }[];
  size?: {
    id: string;
    label: string;
    color: string;
  };
  priority?: {
    id: string;
    label: string;
    color: string;
    order: number;
  };
  assignees?: {
    id: string;
    name: string;
    description: string;
    avatar: string;
    links: IUserLink[];
  }[];
}

interface ITaskCustomField {
  id: string;
  project_id: string;
  name: string;
  type: 'text' | 'number' | 'select' | 'date';
  options: string[];
  created_at?: Date;
  updated_at?: Date;
}

interface ITaskCustomFieldValue {
  id: string;
  task_id: string;
  field_id: string;
  value: string | null;
  created_at?: Date;
  updated_at?: Date;
}

// ==========================================
// PMS Extension Types
// ==========================================
type AssignmentRole = 'developer' | 'tester';

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type TestCasePriority = 'high' | 'medium' | 'low';
type TestCaseStatus = 'not_tested' | 'passed' | 'failed' | 'blocked';

type ReviewStatus = 'pending' | 'approved' | 'changes_requested' | 'rejected';

interface IAttachmentItem {
  id: string;
  name: string;
  url: string;
  uploaded_at?: string;
}

interface IModule {
  id: string;
  project_id: string;
  name: string;
  description: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface IFeature {
  id: string;
  project_id: string;
  module_id: string;
  title: string;
  description: string;
  planned: boolean;
  frontend_doc: string;
  backend_doc: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface IApiDoc {
  id: string;
  project_id: string;
  feature_id: string;
  name: string;
  endpoint: string;
  method: ApiMethod;
  auth_required: boolean;
  description: string;
  parameters: string;
  response: string;
  notes: string;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface ITestCase {
  id: string;
  project_id: string;
  task_id: string;
  written_by?: string | null;
  author?: Pick<IUser, 'id' | 'name' | 'avatar'> | null;
  task?: { id: string; title: string; issue_key?: string | null } | null;
  title: string;
  test_steps: string;
  expected_result: string;
  actual_result: string;
  start_date?: string | null;
  end_date?: string | null;
  priority: TestCasePriority;
  status: TestCaseStatus;
  comments: string;
  attachments: IAttachmentItem[];
  created_at?: string;
  updated_at?: string;
}

interface ITaskReview {
  id: string;
  project_id: string;
  task_id: string;
  reviewer_id?: string | null;
  reviewer?: Pick<IUser, 'id' | 'name' | 'avatar'> | null;
  task?: { id: string; title: string; issue_key?: string | null } | null;
  comments: string;
  status: ReviewStatus;
  created_at?: string;
  updated_at?: string;
}

interface ITimeSheet {
  id: string;
  user_id: string;
  project_id?: string | null;
  task_id?: string | null;
  date: string;
  is_holiday: boolean;
  from_time?: string | null;
  to_time?: string | null;
  duration_minutes: number;
  note: string;
  user?: Pick<IUser, 'id' | 'name' | 'avatar' | 'email'> | null;
  project?: { id: string; name: string; project_key?: string | null } | null;
  task?: {
    id: string;
    title: string;
    issue_key?: string | null;
    issue_type?: IssueType;
  } | null;
  created_at?: string;
  updated_at?: string;
}

interface IKnowledgeBaseDoc {
  id: string;
  kb_number?: number;
  project_id?: string | null;
  title: string;
  description: string;
  tags: string[];
  attachments: IAttachmentItem[];
  created_by?: string | null;
  author?: Pick<IUser, 'id' | 'name' | 'avatar'> | null;
  project?: { id: string; name: string; project_key?: string | null } | null;
  created_at?: string;
  updated_at?: string;
}

interface ITaskAssigneeWithRole {
  user_id: string;
  assignment_role: AssignmentRole;
  assigned_by?: string | null;
}

interface IMyTaskItem {
  id: string;
  title: string;
  issue_key?: string | null;
  issue_type?: IssueType;
  project_id: string;
  project_name: string;
  status_id: string;
  status_label?: string;
  status_color?: string;
  startDate?: string | null;
  endDate?: string | null;
  actual_start_date?: string | null;
  actual_end_date?: string | null;
  roles: AssignmentRole[];
  assignees: Pick<IUser, 'id' | 'name' | 'avatar'>[];
}
