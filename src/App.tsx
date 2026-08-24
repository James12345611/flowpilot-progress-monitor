import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  Bell,
  ClipboardCheck,
  CheckCircle2,
  CheckCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Filter,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Users,
  UserPlus,
  X,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import "./App.css";

type StepStatus = "done" | "active" | "pending" | "blocked";
type StepData = {
  title: string;
  kind: string;
  owner: string;
  due: string;
  status: StepStatus;
  progress: number;
  note: string;
  tag?: string;
};
type ApiNode = StepData & {
  id: string;
  position_x: number;
  position_y: number;
};
type ApiProject = {
  id: string;
  name: string;
  description: string;
  owner: string;
  status: string;
  nodes: ApiNode[];
  edges: Array<{
    id: string;
    source: string;
    target: string;
    label?: string | null;
    variant: string;
  }>;
};
type HistoryItem = {
  id: string;
  node_id: string;
  old_status: string | null;
  new_status: StepStatus;
  progress: number;
  note: string;
  changed_by: string;
  changed_at: string;
};
type ProjectTag = { id: string; name: string; color: string };
type NodeLibraryItem = {
  id: string;
  title: string;
  kind: string;
  owner: string;
  due: string;
  note: string;
  tag: string;
  created_at: string;
  updated_at: string;
};
type WorkflowTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
  version: number;
  node_count: number;
  edge_count: number;
  created_by_id: string | null;
  created_at: string;
  updated_at: string;
};
type WorkflowTemplateVersion = {
  id: string;
  template_id: string;
  version: number;
  name: string;
  description: string;
  category: string;
  change_note: string;
  node_count: number;
  edge_count: number;
  created_at: string;
};
type TaskStatus = "todo" | "in_progress" | "review" | "blocked" | "done" | "cancelled";
type TaskPriority = "low" | "normal" | "high" | "urgent";
type TeamMember = {
  id: string;
  name: string;
  position: string;
  manager_id: string | null;
  manager_name: string | null;
  active: boolean;
  assignment_role: string | null;
};
type TaskItem = {
  id: string;
  project_id: string;
  node_id: string;
  title: string;
  description: string;
  assignee_id: string | null;
  assignee_name: string | null;
  created_by_id: string | null;
  created_by_name: string | null;
  assigned_by_id: string | null;
  assigned_by_name: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
  start_date: string;
  due_date: string;
  acceptance_criteria: string;
  blocked_reason: string;
  next_action: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};
type WeeklyMeeting = {
  id: string;
  project_id: string;
  week_start: string;
  title: string;
  agenda: string;
  notes: string;
  decisions: string;
  next_actions: string;
  status: "draft" | "held" | "archived";
  created_by_id: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};
type WeeklySummary = {
  week_start: string;
  week_end: string;
  project_count: number;
  task_count: number;
  todo_count: number;
  in_progress_count: number;
  blocked_count: number;
  done_count: number;
  overdue_count: number;
  due_this_week_count: number;
  projects: ProjectSummary[];
  tasks: TaskItem[];
  meetings: WeeklyMeeting[];
};
type ProjectSummary = {
  id: string;
  name: string;
  description: string;
  owner: string;
  status: string;
  node_count: number;
  completed_count: number;
  progress: number;
};
const API_BASE = "/api/v1";
const statusMeta: Record<StepStatus, { label: string; color: string }> = {
  done: { label: "已完成", color: "#16856a" },
  active: { label: "进行中", color: "#2765e8" },
  pending: { label: "未开始", color: "#8b93a5" },
  blocked: { label: "阻塞", color: "#d35d46" },
};
const taskStatusMeta: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: "待确认", color: "#8b93a5" },
  in_progress: { label: "进行中", color: "#2765e8" },
  review: { label: "待验收", color: "#b37520" },
  blocked: { label: "阻塞", color: "#d35d46" },
  done: { label: "已完成", color: "#16856a" },
  cancelled: { label: "已取消", color: "#9aa5b4" },
};
const priorityMeta: Record<TaskPriority, { label: string; color: string }> = {
  low: { label: "低", color: "#8b93a5" },
  normal: { label: "普通", color: "#2765e8" },
  high: { label: "高", color: "#b37520" },
  urgent: { label: "紧急", color: "#d35d46" },
};

const initialNodes: Node<StepData>[] = [
  {
    id: "seed",
    type: "step",
    position: { x: 20, y: 40 },
    data: {
      title: "种子数据结构\n确认",
      kind: "输入准备",
      owner: "林晓",
      due: "06/12",
      status: "done",
      progress: 100,
      note: "完成 11 语种种子数据字段、格式和抽样规则确认。",
      tag: "数据准备",
    },
  },
  {
    id: "prompt",
    type: "step",
    position: { x: 260, y: 40 },
    data: {
      title: "语料泛化 Prompt\n设计",
      kind: "Prompt 工程",
      owner: "范思源",
      due: "06/14",
      status: "done",
      progress: 100,
      note: "已完成首版 prompt，包含输入输出结构和本土化约束。",
      tag: "Prompt",
    },
  },
  {
    id: "single",
    type: "step",
    position: { x: 500, y: 40 },
    data: {
      title: "单点测试集\n验证与调优",
      kind: "人工测试",
      owner: "范思源",
      due: "06/17",
      status: "done",
      progress: 100,
      note: "网页端单点交互验证完成，prompt 已完成 2 轮微调。",
      tag: "Prompt",
    },
  },
  {
    id: "batch",
    type: "step",
    position: { x: 20, y: 220 },
    data: {
      title: "小批量 JSONL\n拼接与送跑",
      kind: "送跑准备",
      owner: "陈放",
      due: "06/19",
      status: "active",
      progress: 68,
      note: "正在拼接指定 batch_size 的 query，预计今日提交送跑。",
      tag: "送跑",
    },
  },
  {
    id: "review",
    type: "step",
    position: { x: 260, y: 220 },
    data: {
      title: "专家质检",
      kind: "质量门禁",
      owner: "产品经理",
      due: "06/24",
      status: "pending",
      progress: 0,
      note: "对小批量送跑结果进行质量审核；审核通过后进入全量数据生产，不通过时进入 Prompt 迭代。",
      tag: "质检",
    },
  },
  {
    id: "adjust",
    type: "step",
    position: { x: 500, y: 220 },
    data: {
      title: "依据问题微调\n生产 Prompt",
      kind: "迭代回路",
      owner: "范思源",
      due: "06/26",
      status: "pending",
      progress: 0,
      note: "专家质检未通过时回到此节点，完成问题归因和 prompt 微调。",
      tag: "Prompt",
    },
  },
  {
    id: "fullrun",
    type: "step",
    position: { x: 260, y: 400 },
    data: {
      title: "全量种子数据\n送跑",
      kind: "全量生产",
      owner: "陈放",
      due: "06/30",
      status: "pending",
      progress: 0,
      note: "质检通过后，拼接全量种子数据并提交生产送跑。",
      tag: "送跑",
    },
  },
  {
    id: "clean",
    type: "step",
    position: { x: 500, y: 400 },
    data: {
      title: "结果解析与\n交付清洗",
      kind: "交付准备",
      owner: "林晓",
      due: "07/04",
      status: "pending",
      progress: 0,
      note: "解析全量结果并完成格式、质量和重复项清洗，完成后进入最终质量审核。",
      tag: "交付",
    },
  },
  {
    id: "final_review",
    type: "step",
    position: { x: 740, y: 400 },
    data: {
      title: "最终质量审核",
      kind: "最终质检",
      owner: "范思源",
      due: "待设置",
      status: "pending",
      progress: 0,
      note: "对清洗后的全量结果进行最终质量审核；审核通过后项目形成完整数据闭环。",
      tag: "质检",
    },
  },
];
const initialEdges: Edge[] = [
  { id: "e1", source: "seed", target: "prompt", type: "smoothstep" },
  { id: "e2", source: "prompt", target: "single", type: "smoothstep" },
  { id: "e3", source: "single", target: "batch", type: "smoothstep" },
  { id: "e4", source: "batch", target: "review", type: "smoothstep" },
  {
    id: "e5",
    source: "review",
    target: "fullrun",
    type: "smoothstep",
    label: "通过",
    labelStyle: { fill: "#16856a", fontWeight: 700 },
  },
  {
    id: "e6",
    source: "review",
    target: "adjust",
    type: "smoothstep",
    label: "不通过",
    labelStyle: { fill: "#d35d46", fontWeight: 700 },
    style: { stroke: "#d35d46" },
  },
  {
    id: "e7",
    source: "adjust",
    target: "prompt",
    type: "smoothstep",
    style: { stroke: "#d35d46" },
  },
  { id: "e8", source: "fullrun", target: "clean", type: "smoothstep" },
  { id: "e9", source: "clean", target: "final_review", type: "smoothstep" },
  {
    id: "e10",
    source: "final_review",
    target: "clean",
    type: "smoothstep",
    label: "不通过",
    labelStyle: { fill: "#d35d46", fontWeight: 700 },
    style: { stroke: "#d35d46" },
  },
];

function apiNodeToFlowNode(items: ApiNode[]): Node<StepData>[] {
  return items.map((item) => ({
    id: item.id,
    type: "step",
    position: { x: item.position_x, y: item.position_y },
    data: {
      title: item.title,
      kind: item.kind,
      owner: item.owner,
      due: item.due,
      status: item.status,
      progress: item.progress,
      note: item.note,
      tag: item.tag,
    },
  }));
}
function templateNodesToFlowNodes(items: ApiNode[]): Node<StepData>[] {
  return items.map((item) => ({
    id: item.id,
    type: "step",
    position: { x: item.position_x, y: item.position_y },
    data: { title: item.title, kind: item.kind, owner: item.owner, due: item.due, status: "pending", progress: 0, note: item.note, tag: item.tag },
  }));
}
function templateEdgesToFlowEdges(items: ApiProject["edges"]): Edge[] {
  return items.map((item) => ({
    id: item.id,
    source: item.source,
    target: item.target,
    type: "smoothstep",
    label: item.label ?? undefined,
    sourceHandle: item.id === "e10" ? "failure-source" : undefined,
    targetHandle: item.id === "e10" ? "failure-target" : undefined,
  }));
}
function flowNodesToTemplateNodes(items: Node<StepData>[]): ApiNode[] {
  return items.map((item) => ({
    id: item.id, title: item.data.title, kind: item.data.kind, owner: item.data.owner, due: item.data.due,
    status: "pending", progress: 0, note: item.data.note, tag: item.data.tag || "自定义",
    position_x: Math.round(item.position.x), position_y: Math.round(item.position.y),
  }));
}
function flowEdgesToTemplateEdges(items: Edge[]): ApiProject["edges"] {
  return items.map((item) => ({ id: item.id, source: item.source, target: item.target, label: typeof item.label === "string" ? item.label : null, variant: "default" }));
}
function apiEdgeToFlowEdge(items: ApiProject["edges"]): Edge[] {
  return items.map((item) => ({
    id: item.id,
    source: item.source,
    target: item.target,
    type: "smoothstep",
    label: item.label ?? undefined,
    sourceHandle: item.id === "e10" ? "failure-source" : undefined,
    targetHandle: item.id === "e10" ? "failure-target" : undefined,
    labelStyle:
      item.variant === "success"
        ? { fill: "#16856a", fontWeight: 700 }
        : item.variant === "failure"
          ? { fill: "#d35d46", fontWeight: 700 }
          : undefined,
    style: item.variant === "failure" ? { stroke: "#d35d46" } : undefined,
  }));
}
function StepNode({ data, selected }: NodeProps<Node<StepData>>) {
  const meta = statusMeta[data.status];
  const supportsFinalReviewLoop = data.kind === "最终质检" || data.kind === "交付准备";
  return (
    <div className={`step-node ${data.status} ${selected ? "selected" : ""}`}>
      <Handle type="target" position={Position.Left} />
      {supportsFinalReviewLoop && <Handle type="target" position={Position.Bottom} id="failure-target" style={{ left: "28%" }} />}
      <div className="node-topline">
        <span className="node-kind">{data.kind}</span>
        <span className="node-menu">
          <MoreHorizontal size={15} />
        </span>
      </div>
      <div className="node-title">
        {data.title.split("\n").map((line) => (
          <span key={line}>{line}</span>
        ))}
      </div>
      <div className="node-foot">
        <span className="status-dot" style={{ background: meta.color }} />
        {meta.label}
        <span className="node-progress">{data.progress}%</span>
      </div>
      <Handle type="source" position={Position.Right} />
      {supportsFinalReviewLoop && <Handle type="source" position={Position.Bottom} id="failure-source" style={{ left: "72%" }} />}
    </div>
  );
}
const nodeTypes = { step: StepNode };

function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [templateGraphNodes, setTemplateGraphNodes, onTemplateGraphNodesChange] = useNodesState<Node<StepData>>([]);
  const [templateGraphEdges, setTemplateGraphEdges, onTemplateGraphEdgesChange] = useEdgesState<Edge>([]);
  const [selectedId, setSelectedId] = useState("batch");
  const [filter, setFilter] = useState<"all" | StepStatus>("all");
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [taskEditorOpen, setTaskEditorOpen] = useState(false);
  const [weeklyTaskMode, setWeeklyTaskMode] = useState(false);
  const [weeklyTaskProjectId, setWeeklyTaskProjectId] = useState("");
  const [weeklyTaskNodeId, setWeeklyTaskNodeId] = useState("");
  const [weeklyTaskNodes, setWeeklyTaskNodes] = useState<ApiNode[]>([]);
  const [taskCenterOpen, setTaskCenterOpen] = useState(false);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);
  const [weeklyWeekStart, setWeeklyWeekStart] = useState(() => {
    const value = new Date();
    const mondayOffset = (value.getDay() + 6) % 7;
    value.setDate(value.getDate() - mondayOffset);
    return value.toISOString().slice(0, 10);
  });
  const [meetingEditorOpen, setMeetingEditorOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<WeeklyMeeting | null>(null);
  const [meetingForm, setMeetingForm] = useState({ title: "周会进度同步", agenda: "", notes: "", decisions: "", next_actions: "", status: "draft" as WeeklyMeeting["status"] });
  const [operatorOpen, setOperatorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    assignee_id: "",
    priority: "normal" as TaskPriority,
    status: "todo" as TaskStatus,
    progress: 0,
    start_date: "",
    due_date: "",
    acceptance_criteria: "",
    blocked_reason: "",
    next_action: "",
    update_note: "",
  });
  const [menuOpen, setMenuOpen] = useState<"canvas" | "node" | null>(null);
  const [nav, setNav] = useState("项目总览");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [editForm, setEditForm] = useState<StepData | null>(null);
  const [projectListOpen, setProjectListOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [nodeLibraryOpen, setNodeLibraryOpen] = useState(false);
  const [nodeLibrary, setNodeLibrary] = useState<NodeLibraryItem[]>([]);
  const [editingLibraryNode, setEditingLibraryNode] = useState<NodeLibraryItem | null>(null);
  const [nodeLibraryForm, setNodeLibraryForm] = useState({ title: "", kind: "自定义节点", owner: "待分配", due: "待设置", note: "", tag: "自定义" });
  const [templateLibraryOpen, setTemplateLibraryOpen] = useState(false);
  const [workflowTemplates, setWorkflowTemplates] = useState<WorkflowTemplate[]>([]);
  const [templateTargetProjectId, setTemplateTargetProjectId] = useState("");
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState("all");
  const [templateComposerMode, setTemplateComposerMode] = useState<"text" | "graph">("text");
  const [templateGraphSelectedId, setTemplateGraphSelectedId] = useState("");
  const [templateForm, setTemplateForm] = useState({ name: "", description: "", category: "通用" });
  const [editingTemplate, setEditingTemplate] = useState<WorkflowTemplate | null>(null);
  const [templateEditorNodes, setTemplateEditorNodes] = useState<ApiNode[]>([]);
  const [templateEditorEdges, setTemplateEditorEdges] = useState<ApiProject["edges"]>([]);
  const [templateVersions, setTemplateVersions] = useState<WorkflowTemplateVersion[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [operatorName, setOperatorName] = useState(
    () => localStorage.getItem("flowpilot.operator") || "徐存龙",
  );
  const [memberForm, setMemberForm] = useState({
    name: "",
    position: "实习生",
    manager_id: "",
    assignment_role: "实习生",
  });
  const [tagOpen, setTagOpen] = useState(false);
  const [tags, setTags] = useState<ProjectTag[]>([]);
  const [newTag, setNewTag] = useState({ name: "", color: "#2765e8" });
  const [projectSummaries, setProjectSummaries] = useState<ProjectSummary[]>(
    [],
  );
  const [createProjectForm, setCreateProjectForm] = useState({
    name: "",
    description: "",
    owner: "范思源",
  });
  const [editProjectForm, setEditProjectForm] = useState({
    name: "",
    description: "",
    owner: "范思源",
    status: "active",
  });
  const [currentProjectId, setCurrentProjectId] = useState("demo");
  const [currentProjectMeta, setCurrentProjectMeta] = useState({
    name: "车控智能体 · 类型1 · 英语",
    description: "中文种子语料本土化翻译与泛化，交付下游 TTS 音频合成训练数据",
    owner: "范思源",
    status: "active",
  });
  const selectedNode = nodes.find((node) => node.id === selectedId) ?? nodes[0];
  const activeOperator = members.find((member) => member.name === operatorName);
  const selectedNodeTasks = useMemo(
    () => (selectedNode ? tasks.filter((task) => task.node_id === selectedNode.id) : []),
    [selectedNode, tasks],
  );
  const myTasks = useMemo(
    () => (activeOperator ? tasks.filter((task) => task.assignee_id === activeOperator.id) : []),
    [activeOperator, tasks],
  );
  const counts = useMemo(
    () =>
      nodes.reduce(
        (acc, node) => {
          acc[node.data.status] += 1;
          return acc;
        },
        { done: 0, active: 0, pending: 0, blocked: 0 } as Record<
          StepStatus,
          number
        >,
      ),
    [nodes],
  );
  const overallProgress = useMemo(
    () =>
      nodes.length
        ? Math.round(
            nodes.reduce((sum, node) => sum + node.data.progress, 0) /
              nodes.length,
          )
        : 0,
    [nodes],
  );
  const visibleNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        hidden: filter !== "all" && node.data.status !== filter,
      })),
    [nodes, filter],
  );
  const matchingNodes = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return nodes;
    return nodes.filter((node) =>
      `${node.data.title} ${node.data.kind} ${node.data.owner} ${node.data.tag}`
        .toLowerCase()
        .includes(keyword),
    );
  }, [nodes, searchTerm]);
  const weeklyProjectNames = useMemo(() => new Map((weeklySummary?.projects || []).map((project) => [project.id, project.name])), [weeklySummary]);
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  }, []);
  const loadTasks = useCallback(async (projectId: string) => {
    try {
      const response = await fetch(`${API_BASE}/projects/${projectId}/tasks`);
      if (!response.ok) throw new Error();
      setTasks((await response.json()) as TaskItem[]);
    } catch {
      setTasks([]);
    }
  }, []);
  const loadProject = useCallback(
    async (projectId = currentProjectId, silent = false) => {
      try {
        const response = await fetch(`${API_BASE}/projects/${projectId}`);
        if (!response.ok) throw new Error();
        const project = (await response.json()) as ApiProject;
        setCurrentProjectId(project.id);
        setCurrentProjectMeta({
          name: project.name,
          description: project.description,
          owner: project.owner,
          status: project.status,
        });
        setNodes(apiNodeToFlowNode(project.nodes));
        setEdges(apiEdgeToFlowEdge(project.edges));
        setSelectedId(project.nodes[0]?.id ?? "");
        void loadTasks(project.id);
        if (!silent) showToast("项目数据已刷新");
      } catch {
        if (!silent) showToast("API 未启动，当前保留页面数据");
      } finally {
        setLoading(false);
      }
    },
    [currentProjectId, loadTasks, setEdges, setNodes, showToast],
  );
  useEffect(() => {
    if (currentProjectId) {
      void loadProject(currentProjectId, true);
    }
  }, [currentProjectId, loadProject]);
  const loadHistory = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/projects/${currentProjectId}/history`,
      );
      if (!response.ok) throw new Error();
      setHistory((await response.json()) as HistoryItem[]);
    } catch {
      setHistory([]);
    }
  };
  const loadTags = async () => { try { const response = await fetch(`${API_BASE}/projects/${currentProjectId}/tags`); if (!response.ok) throw new Error(); setTags(await response.json() as ProjectTag[]) } catch { setTags([]) } };
  const loadMembers = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/members`);
      if (!response.ok) throw new Error();
      setMembers((await response.json()) as TeamMember[]);
    } catch {
      setMembers([]);
      showToast("成员数据暂时无法加载，请检查 API");
    }
  }, [showToast]);
  const loadNodeLibrary = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/node-library`);
      if (!response.ok) throw new Error();
      setNodeLibrary((await response.json()) as NodeLibraryItem[]);
    } catch {
      setNodeLibrary([]);
      showToast("节点库暂时无法加载，请检查 API");
    }
  }, [showToast]);
  const loadWorkflowTemplates = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/workflow-templates`);
      if (!response.ok) throw new Error();
      setWorkflowTemplates((await response.json()) as WorkflowTemplate[]);
    } catch {
      setWorkflowTemplates([]);
      showToast("流程模板库暂时无法加载，请检查 API");
    }
  }, [showToast]);
  const selectNode = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedId(node.id);
    setMenuOpen(null);
  }, []);
  const onConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const optimistic = {
        ...connection,
        id: `local-edge-${Date.now()}`,
        type: "smoothstep",
      } as Edge;
      setEdges((current) => addEdge(optimistic, current));
      try {
        const response = await fetch(
          `${API_BASE}/projects/${currentProjectId}/edges`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              source: connection.source,
              target: connection.target,
            }),
          },
        );
        if (!response.ok) throw new Error();
        const saved = (await response.json()) as ApiProject["edges"][number];
        setEdges((current) =>
          current.map((edge) =>
            edge.id === optimistic.id ? apiEdgeToFlowEdge([saved])[0] : edge,
          ),
        );
        showToast("连线已保存");
      } catch {
        showToast("连线已加入页面，API 保存失败");
      }
    },
    [currentProjectId, setEdges, showToast],
  );
  const onNodeDragStop = useCallback(async (_: unknown, node: Node) => {
    try {
      await fetch(`${API_BASE}/nodes/${node.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position_x: Math.round(node.position.x),
          position_y: Math.round(node.position.y),
        }),
      });
    } catch {
      /* local fallback */
    }
  }, []);
  const addNode = async () => {
    const payload = {
      title: "新建监控节点",
      kind: "自定义节点",
      owner: "待分配",
      due: "待设置",
      status: "pending",
      progress: 0,
      note: "填写该节点的进度和验收说明。",
      tag: "自定义",
      position_x: 500,
      position_y: 520,
    };
    try {
      const response = await fetch(
        `${API_BASE}/projects/${currentProjectId}/nodes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!response.ok) throw new Error();
      const created = (await response.json()) as ApiNode;
      setNodes((current) => [...current, apiNodeToFlowNode([created])[0]]);
      setSelectedId(created.id);
      showToast("节点已保存到 FlowPilot API");
    } catch {
      const id = `local-${Date.now()}`;
      setNodes((current) => [
        ...current,
        {
          id,
          type: "step",
          position: { x: 500, y: 520 },
          data: payload as StepData,
        },
      ]);
      setSelectedId(id);
      showToast("API 未连接，已加入本地演示");
    }
  };
  const applyTemplate = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/projects/${currentProjectId}/templates/vehicle-english`,
        { method: "POST" },
      );
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.detail || "模板应用失败");
      }
      const project = (await response.json()) as ApiProject;
      setNodes(apiNodeToFlowNode(project.nodes));
      setEdges(apiEdgeToFlowEdge(project.edges));
      setSelectedId(project.nodes[0]?.id ?? "");
      showToast("标准语料生产链路已创建");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "模板应用失败");
    }
  };
  const markAllNodesComplete = async () => {
    if (!nodes.length) {
      showToast("当前项目暂无节点");
      return;
    }
    if (!window.confirm(`确定将项目“${currentProjectMeta.name}”的 ${nodes.length} 个节点全部标记为已完成吗？进度会统一设置为 100%。`)) return;
    try {
      const response = await fetch(`${API_BASE}/projects/${currentProjectId}/nodes/bulk-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done", progress: 100, note: "项目已一键标记为完成", changed_by: operatorName }),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "批量更新失败");
      const updated = detail as ApiProject;
      setNodes(apiNodeToFlowNode(updated.nodes));
      setEdges(apiEdgeToFlowEdge(updated.edges));
      setSelectedId(updated.nodes[0]?.id ?? "");
      void loadHistory();
      showToast("所有节点已标记为已完成");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "批量更新失败");
    }
  };
  const openProjectEdit = () => {
    void loadMembers();
    setEditProjectForm({
      name: currentProjectMeta.name,
      description: currentProjectMeta.description,
      owner: currentProjectMeta.owner,
      status: currentProjectMeta.status,
    });
    setEditProjectOpen(true);
  };
  const saveProjectEdit = async () => {
    if (!editProjectForm.name.trim()) {
      showToast("项目名称不能为空");
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/projects/${currentProjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editProjectForm),
      });
      if (!response.ok) throw new Error();
      const updated = (await response.json()) as ApiProject;
      setCurrentProjectMeta({
        name: updated.name,
        description: updated.description,
        owner: updated.owner,
        status: updated.status,
      });
      setNodes(apiNodeToFlowNode(updated.nodes));
      setProjectSummaries((current) =>
        current.map((project) =>
          project.id === currentProjectId
            ? {
                ...project,
                name: updated.name,
                description: updated.description,
                owner: updated.owner,
                status: updated.status,
              }
            : project,
        ),
      );
      setEditProjectOpen(false);
      showToast("项目基本信息已保存");
    } catch {
      showToast("项目更新失败，请检查 API");
    }
  };
  const openEdit = () => {
    if (!selectedNode) return;
    setEditForm({ ...selectedNode.data });
    setEditOpen(true);
    setMenuOpen(null);
  };
  const saveEdit = async () => {
    if (!selectedNode || !editForm) return;
    try {
      const response = await fetch(`${API_BASE}/nodes/${selectedNode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (!response.ok) throw new Error();
      const updated = (await response.json()) as ApiNode;
      setNodes((current) =>
        current.map((node) =>
          node.id === selectedNode.id ? apiNodeToFlowNode([updated])[0] : node,
        ),
      );
      setEditOpen(false);
      showToast("节点信息已保存");
    } catch {
      setNodes((current) =>
        current.map((node) =>
          node.id === selectedNode.id ? { ...node, data: editForm } : node,
        ),
      );
      setEditOpen(false);
      showToast("API 未连接，已更新本地页面");
    }
  };
  const deleteSelected = async () => {
    if (
      !selectedNode ||
      !window.confirm(
        `确定删除“${selectedNode.data.title.replace("\n", " ")}”吗？`,
      )
    )
      return;
    try {
      const response = await fetch(`${API_BASE}/nodes/${selectedNode.id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
    } catch {
      /* local fallback */
    }
    setNodes((current) =>
      current.filter((node) => node.id !== selectedNode.id),
    );
    setSelectedId(nodes.find((node) => node.id !== selectedNode.id)?.id ?? "");
    setMenuOpen(null);
    showToast("节点已删除");
  };
  const shareBoard = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("看板链接已复制");
    } catch {
      showToast("当前浏览器不支持自动复制，请手动复制地址");
    }
  };
  const exportBoard = () => {
    const payload = {
      project: currentProjectMeta.name,
      exportedAt: new Date().toISOString(),
      nodes: nodes.map((node) => ({ id: node.id, ...node.data })),
      edges,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "flowpilot-project.json";
    anchor.click();
    URL.revokeObjectURL(url);
    showToast("流程 JSON 已导出");
  };
  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_BASE}/projects`);
      if (!response.ok) throw new Error();
      setProjectSummaries((await response.json()) as ProjectSummary[]);
      setProjectListOpen(true);
    } catch {
      showToast("项目列表暂时无法加载");
    }
  };
  const deleteProject = async (project: ProjectSummary) => {
    if (!window.confirm(`确定删除项目“${project.name}”吗？项目节点、连线、标签和成员分配都会被删除。`)) {
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/projects/${project.id}`, {
        method: "DELETE",
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "项目删除失败");
      const remaining = projectSummaries.filter((item) => item.id !== project.id);
      setProjectSummaries(remaining);
      if (project.id === currentProjectId && remaining.length > 0) {
        setProjectListOpen(false);
        setCurrentProjectId(remaining[0].id);
      } else if (project.id === currentProjectId) {
        setProjectListOpen(false);
        setCurrentProjectId("");
        setNodes([]);
        setEdges([]);
        setSelectedId("");
        setCurrentProjectMeta({
          name: "暂无项目",
          description: "请从“我的项目”创建或选择一个项目开始管理。",
          owner: "",
          status: "archived",
        });
      }
      showToast("项目已删除");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "项目删除失败，请检查 API");
    }
  };
  const handleNav = (label: string) => {
    setNav(label);
    if (label === "我的项目") {
      void loadProjects();
      return;
    }
    if (label === "截止日历") {
      setCalendarOpen(true);
      return;
    }
    if (label === "我的任务") {
      openTaskCenter();
      return;
    }
    if (label === "团队成员") {
      setMemberOpen(true);
      void loadMembers();
      return;
    }
    if (label === "节点库") {
      openNodeLibrary();
      return;
    }
    if (label === "流程模板") {
      openTemplateLibrary();
      return;
    }
    if (label !== "项目总览") showToast(`${label} 页面将在下一阶段接入`);
  };
  const dueNodes = useMemo(
    () =>
      [...nodes]
        .filter((node) => node.data.due && node.data.due !== "待设置")
        .sort((a, b) => a.data.due.localeCompare(b.data.due)),
    [nodes],
  );
  const riskNodes = useMemo(
    () => nodes.filter((node) => node.data.status === "blocked" || node.data.status === "active"),
    [nodes],
  );
  const createProject = async () => {
    if (!createProjectForm.name.trim()) {
      showToast("请填写项目名称");
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createProjectForm),
      });
      if (!response.ok) throw new Error();
      const created = (await response.json()) as ProjectSummary;
      setProjectSummaries((current) => [created, ...current]);
      setCreateProjectOpen(false);
      setProjectListOpen(false);
      setCreateProjectForm({ name: "", description: "", owner: "范思源" });
      setCurrentProjectId(created.id);
      setNav("项目总览");
      void loadProject(created.id, true);
      openTemplateLibrary(created.id);
      showToast("项目已创建，请选择流程模板或稍后自行搭建");
    } catch {
      showToast("项目创建失败，请检查 API");
    }
  };
  const openNotices = () => {
    setNoticeOpen(true);
    void loadHistory();
  };
  const openActivity = () => {
    setActivityOpen(true);
    void loadHistory();
  };
  const openBoard = () => setBoardOpen(true);
  const openTags = () => { setTagOpen(true); void loadTags() };
  const createMember = async () => {
    if (!memberForm.name.trim()) {
      showToast("请填写成员姓名");
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...memberForm,
          manager_id: memberForm.manager_id || null,
        }),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "成员创建失败");
      setMemberForm({ name: "", position: "实习生", manager_id: "", assignment_role: "实习生" });
      await loadMembers();
      showToast(`${detail.name} 已注册到全局成员目录`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "成员创建失败");
    }
  };
  const openNodeLibrary = () => {
    setNav("节点库");
    setNodeLibraryOpen(true);
    setEditingLibraryNode(null);
    setNodeLibraryForm({ title: "", kind: "自定义节点", owner: currentProjectMeta.owner || "待分配", due: "待设置", note: "", tag: "自定义" });
    void loadNodeLibrary();
  };
  const saveNodeLibraryItem = async () => {
    if (!nodeLibraryForm.title.trim()) { showToast("节点名称不能为空"); return; }
    try {
      const response = await fetch(editingLibraryNode ? `${API_BASE}/node-library/${editingLibraryNode.id}` : `${API_BASE}/node-library`, {
        method: editingLibraryNode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nodeLibraryForm),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "节点库保存失败");
      await loadNodeLibrary();
      setEditingLibraryNode(null);
      setNodeLibraryForm({ title: "", kind: "自定义节点", owner: currentProjectMeta.owner || "待分配", due: "待设置", note: "", tag: "自定义" });
      showToast(editingLibraryNode ? "节点模板已更新" : "节点模板已创建");
    } catch (error) { showToast(error instanceof Error ? error.message : "节点库保存失败"); }
  };
  const deleteNodeLibraryItem = async (item: NodeLibraryItem) => {
    if (!window.confirm(`确定删除节点模板“${item.title}”吗？`)) return;
    try {
      const response = await fetch(`${API_BASE}/node-library/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setNodeLibrary((current) => current.filter((entry) => entry.id !== item.id));
      showToast("节点模板已删除");
    } catch { showToast("节点模板删除失败"); }
  };
  const addNodeFromLibrary = async (item: NodeLibraryItem) => {
    try {
      const response = await fetch(`${API_BASE}/projects/${currentProjectId}/nodes/from-library/${item.id}`, { method: "POST" });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "节点添加失败");
      setNodes((current) => [...current, apiNodeToFlowNode([detail as ApiNode])[0]]);
      setSelectedId(detail.id);
      setNodeLibraryOpen(false);
      showToast("节点已从节点库添加到当前项目");
    } catch (error) { showToast(error instanceof Error ? error.message : "节点添加失败"); }
  };
  const openTemplateLibrary = (targetProjectId = currentProjectId) => {
    setNav("流程模板");
    setTemplateTargetProjectId(targetProjectId);
    setTemplateLibraryOpen(true);
    setTemplateForm({ name: "", description: "", category: "通用" });
    setEditingTemplate(null);
    setTemplateEditorNodes([]);
    setTemplateEditorEdges([]);
    setTemplateComposerMode("text");
    setTemplateGraphNodes([]);
    setTemplateGraphEdges([]);
    setTemplateGraphSelectedId("");
    setTemplateVersions([]);
    void loadWorkflowTemplates();
  };
  const saveCurrentAsTemplate = async () => {
    if (!templateForm.name.trim()) { showToast("模板名称不能为空"); return; }
    if (!currentProjectId || !nodes.length) { showToast("当前项目没有可保存的流程"); return; }
    try {
      const response = await fetch(`${API_BASE}/workflow-templates/from-project/${currentProjectId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...templateForm, created_by_id: activeOperator?.id || null }),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "流程模板保存失败");
      setWorkflowTemplates((current) => [detail as WorkflowTemplate, ...current]);
      setTemplateForm({ name: "", description: "", category: "通用" });
      showToast("流程模板已保存");
    } catch (error) { showToast(error instanceof Error ? error.message : "流程模板保存失败"); }
  };
  const editWorkflowTemplate = async (template: WorkflowTemplate) => {
    try {
      const response = await fetch(`${API_BASE}/workflow-templates/${template.id}`);
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "模板详情加载失败");
      setEditingTemplate(template);
      setTemplateForm({ name: detail.name, description: detail.description, category: detail.category || "通用" });
      setTemplateEditorNodes(detail.nodes as ApiNode[]);
      setTemplateEditorEdges(detail.edges as ApiProject["edges"]);
      setTemplateGraphNodes(templateNodesToFlowNodes(detail.nodes as ApiNode[]));
      setTemplateGraphEdges(templateEdgesToFlowEdges(detail.edges as ApiProject["edges"]));
      setTemplateGraphSelectedId((detail.nodes[0] as ApiNode | undefined)?.id || "");
      setTemplateComposerMode("text");
      const versionsResponse = await fetch(`${API_BASE}/workflow-templates/${template.id}/versions`);
      if (versionsResponse.ok) setTemplateVersions((await versionsResponse.json()) as WorkflowTemplateVersion[]);
    } catch (error) { showToast(error instanceof Error ? error.message : "模板详情加载失败"); }
  };
  const startGraphTemplate = () => {
    setEditingTemplate(null);
    setTemplateComposerMode("graph");
    setTemplateForm({ name: "", description: "", category: "通用" });
    const first: Node<StepData> = { id: `draft-${Date.now()}`, type: "step", position: { x: 120, y: 180 }, data: { title: "新建节点", kind: "自定义节点", owner: "待分配", due: "待设置", status: "pending", progress: 0, note: "", tag: "自定义" } };
    setTemplateGraphNodes([first]);
    setTemplateGraphEdges([]);
    setTemplateGraphSelectedId(first.id);
  };
  const switchTemplateComposerMode = (mode: "text" | "graph") => {
    if (mode === "graph" && templateEditorNodes.length) {
      setTemplateGraphNodes(templateNodesToFlowNodes(templateEditorNodes));
      setTemplateGraphEdges(templateEdgesToFlowEdges(templateEditorEdges));
      setTemplateGraphSelectedId(templateEditorNodes[0]?.id || "");
    }
    if (mode === "text" && templateGraphNodes.length) {
      setTemplateEditorNodes(flowNodesToTemplateNodes(templateGraphNodes));
      setTemplateEditorEdges(flowEdgesToTemplateEdges(templateGraphEdges));
    }
    setTemplateComposerMode(mode);
  };
  const updateSelectedTemplateGraphNode = (changes: Partial<StepData>) => {
    setTemplateGraphNodes((current) => current.map((node) => node.id === templateGraphSelectedId ? { ...node, data: { ...node.data, ...changes } } : node));
  };
  const addTemplateGraphNode = () => {
    const id = `draft-${Date.now()}`;
    const next: Node<StepData> = { id, type: "step", position: { x: 160 + templateGraphNodes.length * 180, y: 320 }, data: { title: "新建节点", kind: "自定义节点", owner: "待分配", due: "待设置", status: "pending", progress: 0, note: "", tag: "自定义" } };
    setTemplateGraphNodes((current) => [...current, next]);
    setTemplateGraphSelectedId(id);
  };
  const deleteSelectedTemplateGraphNode = () => {
    if (!templateGraphSelectedId) return;
    setTemplateGraphNodes((current) => current.filter((node) => node.id !== templateGraphSelectedId));
    setTemplateGraphEdges((current) => current.filter((edge) => edge.source !== templateGraphSelectedId && edge.target !== templateGraphSelectedId));
    setTemplateGraphSelectedId("");
  };
  const connectTemplateGraph = (connection: Connection) => {
    if (!connection.source || !connection.target || connection.source === connection.target) return;
    setTemplateGraphEdges((current) => current.some((edge) => edge.source === connection.source && edge.target === connection.target) ? current : [...current, { id: `draft-edge-${Date.now()}`, source: connection.source!, target: connection.target!, type: "smoothstep" }]);
  };
  const addTemplateEditorNode = () => {
    const id = `draft-${Date.now()}`;
    setTemplateEditorNodes((current) => [...current, { id, title: "新模板节点", kind: "自定义节点", owner: "待分配", due: "待设置", status: "pending", progress: 0, note: "", tag: "自定义", position_x: 120 + current.length * 220, position_y: 180 }]);
  };
  const deleteTemplateEditorNode = (nodeId: string) => {
    setTemplateEditorNodes((current) => current.filter((node) => node.id !== nodeId));
    setTemplateEditorEdges((current) => current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
  };
  const saveWorkflowTemplateEdits = async () => {
    if (!editingTemplate || !templateForm.name.trim()) { showToast("模板名称不能为空"); return; }
    const nodesToSave = templateComposerMode === "graph" ? flowNodesToTemplateNodes(templateGraphNodes) : templateEditorNodes;
    const edgesToSave = templateComposerMode === "graph" ? flowEdgesToTemplateEdges(templateGraphEdges) : templateEditorEdges;
    if (edgesToSave.some((edge) => !nodesToSave.some((node) => node.id === edge.source) || !nodesToSave.some((node) => node.id === edge.target))) { showToast("请修正无效的模板连线"); return; }
    try {
      const response = await fetch(`${API_BASE}/workflow-templates/${editingTemplate.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...templateForm, nodes: nodesToSave, edges: edgesToSave, change_note: `${templateComposerMode === "graph" ? "流程图" : "文字"}编辑器更新` }),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "模板保存失败");
      const summary: WorkflowTemplate = { id: detail.id, name: detail.name, description: detail.description, category: detail.category, version: detail.version, node_count: detail.nodes.length, edge_count: detail.edges.length, created_by_id: detail.created_by_id, created_at: detail.created_at, updated_at: detail.updated_at };
      setWorkflowTemplates((current) => current.map((item) => item.id === summary.id ? summary : item));
      setEditingTemplate(summary);
      setTemplateEditorNodes(detail.nodes as ApiNode[]);
      setTemplateEditorEdges(detail.edges as ApiProject["edges"]);
      setTemplateGraphNodes(templateNodesToFlowNodes(detail.nodes as ApiNode[]));
      setTemplateGraphEdges(templateEdgesToFlowEdges(detail.edges as ApiProject["edges"]));
      const versionsResponse = await fetch(`${API_BASE}/workflow-templates/${summary.id}/versions`);
      if (versionsResponse.ok) setTemplateVersions((await versionsResponse.json()) as WorkflowTemplateVersion[]);
      showToast(`模板已保存，当前为 V${summary.version}`);
    } catch (error) { showToast(error instanceof Error ? error.message : "模板保存失败"); }
  };
  const saveGraphTemplate = async () => {
    if (!templateForm.name.trim()) { showToast("模板名称不能为空"); return; }
    const nodesToSave = flowNodesToTemplateNodes(templateGraphNodes);
    const edgesToSave = flowEdgesToTemplateEdges(templateGraphEdges);
    if (!nodesToSave.length) { showToast("请至少添加一个模板节点"); return; }
    if (edgesToSave.some((edge) => !nodesToSave.some((node) => node.id === edge.source) || !nodesToSave.some((node) => node.id === edge.target))) { showToast("请修正无效的模板连线"); return; }
    try {
      const response = await fetch(`${API_BASE}/workflow-templates`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...templateForm, nodes: nodesToSave, edges: edgesToSave, created_by_id: activeOperator?.id || null }) });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "图形模板保存失败");
      const saved: WorkflowTemplate = { id: detail.id, name: detail.name, description: detail.description, category: detail.category, version: detail.version, node_count: detail.nodes.length, edge_count: detail.edges.length, created_by_id: detail.created_by_id, created_at: detail.created_at, updated_at: detail.updated_at };
      setWorkflowTemplates((current) => [saved, ...current]);
      setTemplateComposerMode("text");
      setTemplateGraphNodes([]);
      setTemplateGraphEdges([]);
      setTemplateForm({ name: "", description: "", category: "通用" });
      showToast("图形流程模板已保存到全局模板库");
    } catch (error) { showToast(error instanceof Error ? error.message : "图形模板保存失败"); }
  };
  const restoreWorkflowTemplateVersion = async (version: WorkflowTemplateVersion) => {
    if (!editingTemplate) return;
    if (!window.confirm(`确定将模板恢复为 V${version.version} 吗？系统会生成一个新的当前版本。`)) return;
    try {
      const response = await fetch(`${API_BASE}/workflow-templates/${editingTemplate.id}/versions/${version.version}/restore`, { method: "POST" });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "模板版本回滚失败");
      const summary: WorkflowTemplate = { id: detail.id, name: detail.name, description: detail.description, category: detail.category, version: detail.version, node_count: detail.nodes.length, edge_count: detail.edges.length, created_by_id: detail.created_by_id, created_at: detail.created_at, updated_at: detail.updated_at };
      setWorkflowTemplates((current) => current.map((item) => item.id === summary.id ? summary : item));
      setEditingTemplate(summary);
      setTemplateForm({ name: summary.name, description: summary.description, category: summary.category });
      setTemplateEditorNodes(detail.nodes as ApiNode[]);
      setTemplateEditorEdges(detail.edges as ApiProject["edges"]);
      setTemplateGraphNodes(templateNodesToFlowNodes(detail.nodes as ApiNode[]));
      setTemplateGraphEdges(templateEdgesToFlowEdges(detail.edges as ApiProject["edges"]));
      const versionsResponse = await fetch(`${API_BASE}/workflow-templates/${summary.id}/versions`);
      if (versionsResponse.ok) setTemplateVersions((await versionsResponse.json()) as WorkflowTemplateVersion[]);
      showToast(`模板已回滚到 V${version.version}，当前版本为 V${summary.version}`);
    } catch (error) { showToast(error instanceof Error ? error.message : "模板版本回滚失败"); }
  };
  const applyWorkflowTemplate = async (template: WorkflowTemplate) => {
    const targetProjectId = templateTargetProjectId || currentProjectId;
    if (!targetProjectId) { showToast("请先选择目标项目"); return; }
    try {
      const response = await fetch(`${API_BASE}/projects/${targetProjectId}/templates/${template.id}`, { method: "POST" });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "流程模板套用失败");
      if (targetProjectId === currentProjectId) {
        const project = detail as ApiProject;
        setNodes(apiNodeToFlowNode(project.nodes));
        setEdges(apiEdgeToFlowEdge(project.edges));
        setSelectedId(project.nodes[0]?.id || "");
      }
      setTemplateLibraryOpen(false);
      showToast(`已套用流程模板“${template.name}”`);
    } catch (error) { showToast(error instanceof Error ? error.message : "流程模板套用失败"); }
  };
  const deleteWorkflowTemplate = async (template: WorkflowTemplate) => {
    if (!window.confirm(`确定删除流程模板“${template.name}”吗？`)) return;
    try {
      const response = await fetch(`${API_BASE}/workflow-templates/${template.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setWorkflowTemplates((current) => current.filter((entry) => entry.id !== template.id));
      showToast("流程模板已删除");
    } catch { showToast("流程模板删除失败"); }
  };
  const resetTaskForm = (nodeId?: string) => {
    setEditingTask(null);
    setTaskForm({
      title: "",
      description: "",
      assignee_id: "",
      priority: "normal",
      status: "todo",
      progress: 0,
      start_date: "",
      due_date: "",
      acceptance_criteria: "",
      blocked_reason: "",
      next_action: nodeId ? "围绕当前节点推进任务。" : "",
      update_note: "",
    });
  };
  const openNewTask = () => {
    if (!selectedNode || !currentProjectId) {
      showToast("请先选择一个项目和流程节点");
      return;
    }
    void loadMembers();
    setWeeklyTaskMode(false);
    resetTaskForm(selectedNode.id);
    setTaskEditorOpen(true);
  };
  const openTask = (task: TaskItem) => {
    void loadMembers();
    setWeeklyTaskMode(false);
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description,
      assignee_id: task.assignee_id || "",
      priority: task.priority,
      status: task.status,
      progress: task.progress,
      start_date: task.start_date,
      due_date: task.due_date,
      acceptance_criteria: task.acceptance_criteria,
      blocked_reason: task.blocked_reason,
      next_action: task.next_action,
      update_note: "",
    });
    setTaskEditorOpen(true);
  };
  const saveTask = async () => {
    if (!taskForm.title.trim()) {
      showToast("请填写任务标题");
      return;
    }
    if (!activeOperator) {
      showToast("请先选择当前操作人");
      setOperatorOpen(true);
      void loadMembers();
      return;
    }
    const taskProjectId = weeklyTaskMode ? weeklyTaskProjectId : currentProjectId;
    const taskNodeId = weeklyTaskMode ? weeklyTaskNodeId : selectedNode?.id;
    if (!editingTask && (!taskProjectId || !taskNodeId)) {
      showToast("请选择项目和流程节点");
      return;
    }
    const body = {
      ...taskForm,
      assignee_id: taskForm.assignee_id || null,
      ...(editingTask
        ? { updated_by_id: activeOperator.id }
        : {
            node_id: taskNodeId,
            created_by_id: activeOperator.id,
            assigned_by_id: activeOperator.id,
          }),
    };
    try {
      const response = await fetch(
        editingTask
          ? `${API_BASE}/tasks/${editingTask.id}`
          : `${API_BASE}/projects/${taskProjectId}/tasks`,
        {
          method: editingTask ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "任务保存失败");
      const saved = detail as TaskItem;
      setTasks((current) => editingTask
        ? current.map((task) => task.id === saved.id ? saved : task)
        : taskProjectId === currentProjectId ? [...current, saved] : current);
      setTaskEditorOpen(false);
      setWeeklyTaskMode(false);
      showToast(editingTask ? "任务已更新" : "任务已下发");
      if (weeklyTaskMode) void loadWeeklySummary();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "任务保存失败，请检查 API");
    }
  };
  const confirmTask = async (task: TaskItem) => {
    if (!activeOperator) {
      showToast("请先选择当前操作人");
      setOperatorOpen(true);
      void loadMembers();
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/tasks/${task.id}/confirm?operator_id=${encodeURIComponent(activeOperator.id)}`, { method: "POST" });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "任务确认失败");
      setTasks((current) => current.map((item) => item.id === task.id ? detail as TaskItem : item));
      showToast("任务已确认，状态更新为进行中");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "任务确认失败");
    }
  };
  const openTaskCenter = () => {
    setTaskCenterOpen(true);
    void loadMembers();
    if (currentProjectId) void loadTasks(currentProjectId);
  };
  const loadWeeklyTaskNodes = async (projectId: string) => {
    if (!projectId) {
      setWeeklyTaskNodes([]);
      setWeeklyTaskNodeId("");
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/projects/${projectId}`);
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "项目流程加载失败");
      const project = detail as ApiProject;
      setWeeklyTaskNodes(project.nodes);
      setWeeklyTaskNodeId(project.nodes[0]?.id || "");
    } catch (error) {
      setWeeklyTaskNodes([]);
      setWeeklyTaskNodeId("");
      showToast(error instanceof Error ? error.message : "项目流程加载失败");
    }
  };
  const openWeeklyTask = () => {
    if (!activeOperator) {
      showToast("请先选择当前操作人");
      setOperatorOpen(true);
      void loadMembers();
      return;
    }
    const projects = weeklySummary?.projects || projectSummaries;
    const projectId = currentProjectId && projects.some((project) => project.id === currentProjectId)
      ? currentProjectId
      : projects[0]?.id || "";
    setWeeklyTaskMode(true);
    setWeeklyTaskProjectId(projectId);
    resetTaskForm();
    void loadMembers();
    void loadWeeklyTaskNodes(projectId);
    setTaskEditorOpen(true);
  };
  const loadWeeklySummary = useCallback(async (weekStart = weeklyWeekStart) => {
    setWeeklyLoading(true);
    try {
      const response = await fetch(`${API_BASE}/weekly/summary?week_start=${encodeURIComponent(weekStart)}`);
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "周会数据加载失败");
      setWeeklySummary(detail as WeeklySummary);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "周会数据加载失败");
    } finally {
      setWeeklyLoading(false);
    }
  }, [showToast, weeklyWeekStart]);
  const openWeekly = () => {
    setNav("周会工作台");
    setWeeklyOpen(true);
    void loadWeeklySummary();
  };
  const openMeetingEditor = (meeting?: WeeklyMeeting) => {
    setEditingMeeting(meeting || null);
    setMeetingForm(meeting ? { title: meeting.title, agenda: meeting.agenda, notes: meeting.notes, decisions: meeting.decisions, next_actions: meeting.next_actions, status: meeting.status } : { title: "周会进度同步", agenda: "", notes: "", decisions: "", next_actions: "", status: "draft" });
    setMeetingEditorOpen(true);
  };
  const saveMeeting = async () => {
    if (!meetingForm.title.trim()) { showToast("周会标题不能为空"); return; }
    try {
      const response = await fetch(editingMeeting ? `${API_BASE}/meetings/${editingMeeting.id}` : `${API_BASE}/projects/${currentProjectId}/meetings`, {
        method: editingMeeting ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingMeeting ? meetingForm : { ...meetingForm, week_start: weeklyWeekStart, created_by_id: activeOperator?.id || null }),
      });
      const detail = await response.json().catch(() => null);
      if (!response.ok) throw new Error(detail?.detail || "周会记录保存失败");
      setMeetingEditorOpen(false);
      showToast(editingMeeting ? "周会记录已更新" : "周会记录已创建");
      await loadWeeklySummary();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "周会记录保存失败");
    }
  };
  const changeOperator = (memberId: string) => {
    const member = members.find((item) => item.id === memberId);
    if (!member) return;
    setOperatorName(member.name);
    localStorage.setItem("flowpilot.operator", member.name);
    setOperatorOpen(false);
    showToast(`当前操作人已切换为 ${member.name}`);
  };
  const createTag = async () => { if (!newTag.name.trim()) { showToast("标签名称不能为空"); return } try { const response = await fetch(`${API_BASE}/projects/${currentProjectId}/tags`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newTag) }); if (!response.ok) { const detail = await response.json().catch(() => null); throw new Error(detail?.detail || "标签创建失败") } const created = await response.json() as ProjectTag; setTags((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name))); setNewTag({ name: "", color: "#2765e8" }); showToast("标签已创建") } catch (error) { showToast(error instanceof Error ? error.message : "标签创建失败") } };
  const deleteTag = async (tag: ProjectTag) => { try { const response = await fetch(`${API_BASE}/tags/${tag.id}`, { method: "DELETE" }); if (!response.ok) throw new Error(); setTags((current) => current.filter((item) => item.id !== tag.id)); showToast("标签已删除") } catch { showToast("标签删除失败") } };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={18} />
          </div>
          <span>FlowPilot</span>
        </div>
        <button
          className="workspace-switch"
          onClick={() => showToast("当前工作区：智能体数据组")}
        >
          <div className="workspace-avatar">智</div>
          <div>
            <strong>智能体数据组</strong>
            <span>产品工作区</span>
          </div>
          <ChevronDown size={15} />
        </button>
        <div className="nav-label">工作台</div>
        <nav>
          <button
            className={`nav-item ${nav === "项目总览" ? "active" : ""}`}
            onClick={() => handleNav("项目总览")}
          >
            <LayoutDashboard size={17} />
            项目总览
          </button>
          <button
            className={`nav-item ${nav === "我的项目" ? "active" : ""}`}
            onClick={() => handleNav("我的项目")}
          >
            <FolderKanban size={17} />
            我的项目<span className="nav-count">4</span>
          </button>
          <button
            className={`nav-item ${nav === "截止日历" ? "active" : ""}`}
            onClick={() => handleNav("截止日历")}
          >
            <CalendarDays size={17} />
            截止日历
          </button>
          <button
            className={`nav-item ${nav === "我的任务" ? "active" : ""}`}
            onClick={() => handleNav("我的任务")}
          >
            <ListTodo size={17} />
            我的任务
            {myTasks.filter((task) => task.status !== "done" && task.status !== "cancelled").length > 0 && (
              <span className="nav-count">{myTasks.filter((task) => task.status !== "done" && task.status !== "cancelled").length}</span>
            )}
          </button>
          <button
            className={`nav-item ${nav === "周会工作台" ? "active" : ""}`}
            onClick={openWeekly}
          >
            <ClipboardCheck size={17} />
            周会工作台
            {weeklySummary && weeklySummary.blocked_count > 0 && <span className="nav-count warning-count">{weeklySummary.blocked_count}</span>}
          </button>
        </nav>
        <div className="nav-label">管理</div>
        <nav>
          <button className={`nav-item ${nav === "团队成员" ? "active" : ""}`} onClick={() => handleNav("团队成员")}>
            <Users size={17} />
            团队成员
          </button>
          <button className={`nav-item ${nav === "节点库" ? "active" : ""}`} onClick={() => handleNav("节点库")}>
            <ListTodo size={17} />
            节点库
          </button>
          <button className={`nav-item ${nav === "流程模板" ? "active" : ""}`} onClick={() => handleNav("流程模板")}>
            <Sparkles size={17} />
            流程模板
          </button>
          <button className="nav-item" onClick={() => handleNav("工作区设置")}>
            <Settings2 size={17} />
            工作区设置
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="help-card"
            onClick={() => showToast("本周有 2 个节点即将到期")}
          >
            <Sparkles size={17} />
            <div>
              <strong>本周进度提醒</strong>
              <span>2 个节点即将到期</span>
            </div>
          </button>
          <button
            className="user-row"
            onClick={() => {
              setOperatorOpen(true);
              void loadMembers();
            }}
          >
            <div className="user-avatar">{operatorName.slice(0, 1)}</div>
            <div>
              <strong>{operatorName}</strong>
              <span>{activeOperator?.position || "当前操作人"}</span>
            </div>
            <MoreHorizontal size={17} />
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>项目总览</span>
            <span>/</span>
            <strong>{currentProjectMeta.name}</strong>
          </div>
          <div className="top-actions">
            <button
              className="icon-button"
              title="搜索"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={18} />
            </button>
            <button className="icon-button" title="通知" onClick={openNotices}>
              <Bell size={18} />
              {riskNodes.length > 0 && <i />}
            </button>
            <div className="top-avatar">周</div>
          </div>
        </header>
        <div className="content-wrap">
          <section className="project-head">
            <div>
              <div className="eyebrow">
                <span
                  className={`live-dot ${currentProjectMeta.status === "archived" ? "archived-dot" : ""}`}
                />
                {currentProjectMeta.status === "archived"
                  ? "已归档项目"
                  : "进行中项目"}{" "}
                <span className="slash">/</span> 项目监控
              </div>
              <h1>{currentProjectMeta.name}</h1>
              <p>{currentProjectMeta.description}</p>
            </div>
            <div className="head-actions">
              <button className="secondary-button" onClick={() => void markAllNodesComplete()} disabled={!nodes.length || counts.done === nodes.length}>
                <CheckCheck size={15} />
                一键完成
              </button>
              <button className="secondary-button" onClick={openProjectEdit}>
                <Settings2 size={15} />
                编辑项目
              </button>
              <button className="secondary-button" onClick={shareBoard}>
                <Upload size={15} />
                分享看板
              </button>
              <button className="primary-button" onClick={addNode}>
                <Plus size={16} />
                新建节点
              </button>
            </div>
          </section>
          <section className="summary-grid">
            <div className="summary-card">
              <span className="summary-label">整体进度</span>
              <strong>{overallProgress}%</strong>
              <div className="progress-track">
                <span style={{ width: `${overallProgress}%` }} />
              </div>
              <small>
                较上周 <b>+8%</b>
              </small>
            </div>
            <div className="summary-card">
              <span className="summary-label">节点状态</span>
              <div className="status-summary">
                <span>
                  <b className="green">{counts.done}</b> 已完成
                </span>
                <span>
                  <b className="blue">{counts.active}</b> 进行中
                </span>
                <span>
                  <b className="gray">{counts.pending}</b> 未开始
                </span>
              </div>
              <small>共 {nodes.length} 个监控节点</small>
            </div>
            <div className="summary-card">
              <span className="summary-label">最近截止</span>
              <strong className="due-date">06月19日</strong>
              <small>
                <AlertTriangle size={13} /> 小批量 JSONL 拼接与送跑
              </small>
            </div>
            <div className="summary-card">
              <span className="summary-label">项目负责人</span>
              <div className="owner-block">
                <div className="owner-avatar">{currentProjectMeta.owner.slice(0, 1) || "-"}</div>
                <div>
                  <strong>{currentProjectMeta.owner || "未设置"}</strong>
                  <small>最近更新于 2 小时前</small>
                </div>
              </div>
            </div>
          </section>
          <section className="workspace-panel">
            <div className="panel-heading">
              <div>
                <h2>全链路流程</h2>
                <span>
                  {loading
                    ? "正在连接 FlowPilot API…"
                    : nodes.length === 0
                      ? "空项目：选择模板开始搭建"
                      : "拖拽节点调整顺序，连接节点创建依赖关系"}
                </span>
              </div>
              <div className="panel-tools">
                {nodes.length > 0 && (
                  <button className="secondary-button board-button" onClick={openBoard}>
                    <LayoutDashboard size={14} />
                    进度看板
                  </button>
                )}
                {nodes.length === 0 && (
                  <button
                    className="secondary-button template-button"
                    onClick={() => void applyTemplate()}
                  >
                    <Sparkles size={14} />
                    套用标准链路
                  </button>
                )}
                <div className="filter-control">
                  <Filter size={15} />
                  <select
                    value={filter}
                    onChange={(event) =>
                      setFilter(event.target.value as "all" | StepStatus)
                    }
                  >
                    <option value="all">全部状态</option>
                    <option value="done">已完成</option>
                    <option value="active">进行中</option>
                    <option value="pending">未开始</option>
                    <option value="blocked">阻塞</option>
                  </select>
                </div>
                <button
                  className="icon-button"
                  title="导出流程"
                  onClick={exportBoard}
                >
                  <ArrowDownToLine size={17} />
                </button>
                <div className="menu-anchor">
                  <button
                    className="icon-button"
                    title="更多流程操作"
                    onClick={() =>
                      setMenuOpen(menuOpen === "canvas" ? null : "canvas")
                    }
                  >
                    <MoreHorizontal size={17} />
                  </button>
                  {menuOpen === "canvas" && (
                    <div className="action-menu">
                      <button onClick={() => { openNodeLibrary(); setMenuOpen(null); }}>从节点库添加</button>
                      <button onClick={() => { openTemplateLibrary(); setMenuOpen(null); }}>流程模板库</button>
                      <button onClick={() => { openTags(); setMenuOpen(null); }}>管理标签</button>
                      <button
                        onClick={() => {
                          void loadProject();
                          setMenuOpen(null);
                        }}
                      >
                        刷新数据
                      </button>
                      <button
                        onClick={() => {
                          setFilter("all");
                          setMenuOpen(null);
                          showToast("筛选已重置");
                        }}
                      >
                        重置筛选
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flow-layout">
              <div className="flow-canvas">
                <ReactFlow
                  nodes={visibleNodes}
                  edges={edges}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onNodeClick={selectNode}
                  onConnect={onConnect}
                  onNodeDragStop={onNodeDragStop}
                  nodeTypes={nodeTypes}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                  proOptions={{ hideAttribution: true }}
                >
                  <Background color="#dfe5ee" gap={20} size={1} />
                  <Controls showInteractive={false} />
                </ReactFlow>
              </div>
              <aside className="detail-panel">
                <div className="detail-header">
                  <div>
                    <span className="detail-kicker">节点详情</span>
                    <h3>
                      {selectedNode?.data.title.replace("\n", " ") ??
                        "未选择节点"}
                    </h3>
                  </div>
                  <div className="menu-anchor">
                    <button
                      className="icon-button"
                      title="节点操作"
                      onClick={() =>
                        setMenuOpen(menuOpen === "node" ? null : "node")
                      }
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {menuOpen === "node" && (
                      <div className="action-menu right">
                        <button onClick={openEdit}>编辑节点</button>
                        <button
                          className="danger-item"
                          onClick={() => void deleteSelected()}
                        >
                          <Trash2 size={14} />
                          删除节点
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {selectedNode && (
                  <>
                    <div className="detail-status">
                      <span
                        className="status-pill"
                        style={{
                          color: statusMeta[selectedNode.data.status].color,
                          background: `${statusMeta[selectedNode.data.status].color}15`,
                        }}
                      >
                        <span
                          className="status-dot"
                          style={{
                            background:
                              statusMeta[selectedNode.data.status].color,
                          }}
                        />
                        {statusMeta[selectedNode.data.status].label}
                      </span>
                      <span className="detail-kind">
                        {selectedNode.data.kind}
                      </span>
                    </div>
                    <div className="detail-progress">
                      <div>
                        <span>完成进度</span>
                        <strong>{selectedNode.data.progress}%</strong>
                      </div>
                      <div className="progress-track">
                        <span
                          style={{
                            width: `${selectedNode.data.progress}%`,
                            background:
                              statusMeta[selectedNode.data.status].color,
                          }}
                        />
                      </div>
                    </div>
                    <div className="detail-fields">
                      <div>
                        <span>负责人</span>
                        <strong>
                          <span className="mini-avatar">
                            {selectedNode.data.owner.slice(0, 1)}
                          </span>
                          {selectedNode.data.owner}
                        </strong>
                      </div>
                      <div>
                        <span>截止日期</span>
                        <strong>
                          <Clock3 size={15} />
                          {selectedNode.data.due}
                        </strong>
                      </div>
                      <div>
                        <span>标签</span>
                        <strong>
                          <span className="tag-chip">
                            {selectedNode.data.tag}
                          </span>
                        </strong>
                      </div>
                    </div>
                    <div className="detail-note">
                      <span>进度说明</span>
                      <p>{selectedNode.data.note}</p>
                    </div>
                    <div className="node-task-section">
                      <div className="node-task-heading">
                        <div>
                          <span>执行任务</span>
                          <strong>{selectedNodeTasks.length}</strong>
                        </div>
                        <button className="task-add-button" title="下发任务" onClick={openNewTask}>
                          <Send size={13} />
                          下发任务
                        </button>
                      </div>
                      <div className="node-task-list">
                        {selectedNodeTasks.length ? selectedNodeTasks.map((task) => {
                          const taskMeta = taskStatusMeta[task.status];
                          const priority = priorityMeta[task.priority];
                          return (
                            <div className="node-task-card" key={task.id} role="button" tabIndex={0} onClick={() => openTask(task)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openTask(task); } }}>
                              <div className="node-task-card-top">
                                <strong>{task.title}</strong>
                                <span className="task-priority" style={{ color: priority.color }}>{priority.label}</span>
                              </div>
                              <div className="node-task-card-meta">
                                <span className="task-status-pill" style={{ color: taskMeta.color, background: `${taskMeta.color}15` }}>{taskMeta.label}</span>
                                <span>{task.assignee_name || "待分配"}</span>
                                <span>{task.due_date || "未设置 deadline"}</span>
                              </div>
                              <div className="progress-track"><span style={{ width: `${task.progress}%`, background: taskMeta.color }} /></div>
                              <div className="node-task-card-foot"><span>{task.progress}%</span>{task.status === "todo" && <button className="task-confirm-button" onClick={(event) => { event.stopPropagation(); void confirmTask(task); }}><CheckCircle2 size={12} />确认任务</button>}</div>
                            </div>
                          );
                        }) : <div className="compact-empty">当前节点还没有执行任务</div>}
                      </div>
                    </div>
                    <button className="edit-button" onClick={openEdit}>
                      编辑节点信息
                    </button>
                  </>
                )}
              </aside>
            </div>
          </section>
          <section className="activity-row">
            <div className="activity-heading">
              <h2>最近动态</h2>
              <button onClick={openActivity}>
                查看全部 <ChevronDown size={14} />
              </button>
            </div>
            <div className="activity-list">
              <div className="activity-item">
                <div className="activity-icon green-bg">
                  <Check size={15} />
                </div>
                <div>
                  <strong>单点测试集验证与调优</strong>
                  <span>范思源将节点标记为已完成</span>
                </div>
                <time>2 小时前</time>
              </div>
              <div className="activity-item">
                <div className="activity-icon blue-bg">
                  <MessageSquareText size={15} />
                </div>
                <div>
                  <strong>小批量 JSONL 拼接与送跑</strong>
                  <span>陈放更新进度至 68%</span>
                </div>
                <time>今天 09:42</time>
              </div>
              <div className="activity-item">
                <div className="activity-icon amber-bg">
                  <CalendarDays size={15} />
                </div>
                <div>
                  <strong>专家质检</strong>
                  <span>截止日期设置为 06 月 24 日</span>
                </div>
                <time>昨天 16:18</time>
              </div>
            </div>
          </section>
        </div>
      </main>
      {toast && (
        <div className="toast">
          <Check size={15} />
          {toast}
        </div>
      )}
      {searchOpen && (
        <div className="overlay" onMouseDown={() => setSearchOpen(false)}>
          <div
            className="search-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">快速搜索</span>
                <h3>查找流程节点</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setSearchOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="search-input">
              <Search size={16} />
              <input
                autoFocus
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="搜索节点名称、负责人或标签"
              />
            </div>
            <div className="search-results">
              {matchingNodes.length ? (
                matchingNodes.map((node) => (
                  <button
                    key={node.id}
                    className="search-result"
                    onClick={() => {
                      setSelectedId(node.id);
                      setSearchOpen(false);
                      setSearchTerm("");
                    }}
                  >
                    <span
                      className="status-dot"
                      style={{ background: statusMeta[node.data.status].color }}
                    />
                    <span>
                      <strong>{node.data.title.replace("\n", " ")}</strong>
                      <small>
                        {node.data.owner} · {statusMeta[node.data.status].label}
                      </small>
                    </span>
                    <ChevronDown size={14} />
                  </button>
                ))
              ) : (
                <div className="empty-state">没有找到匹配节点</div>
              )}
            </div>
          </div>
        </div>
      )}
      {editOpen && editForm && (
        <div className="overlay" onMouseDown={() => setEditOpen(false)}>
          <div
            className="edit-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">节点详情</span>
                <h3>编辑监控节点</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setEditOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="form-grid">
              <label>
                节点名称
                <input
                  value={editForm.title}
                  onChange={(event) =>
                    setEditForm({ ...editForm, title: event.target.value })
                  }
                />
              </label>
              <label>
                节点类型
                <input
                  value={editForm.kind}
                  onChange={(event) =>
                    setEditForm({ ...editForm, kind: event.target.value })
                  }
                />
              </label>
              <label>
                项目负责人（随项目变更）
                <input
                  readOnly
                  value={editForm.owner}
                />
              </label>
              <label>
                截止日期
                <input
                  value={editForm.due}
                  onChange={(event) =>
                    setEditForm({ ...editForm, due: event.target.value })
                  }
                />
              </label>
              <label>
                状态
                <select
                  value={editForm.status}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      status: event.target.value as StepStatus,
                    })
                  }
                >
                  <option value="pending">未开始</option>
                  <option value="active">进行中</option>
                  <option value="blocked">阻塞</option>
                  <option value="done">已完成</option>
                </select>
              </label>
              <label>
                完成进度
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={editForm.progress}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      progress: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label className="wide-field">
                标签
                <input
                  list="project-tags"
                  value={editForm.tag ?? ""}
                  onChange={(event) =>
                    setEditForm({ ...editForm, tag: event.target.value })
                  }
                />
                <datalist id="project-tags">
                  {tags.map((tag) => <option key={tag.id} value={tag.name} />)}
                </datalist>
              </label>
              <label className="wide-field">
                进度说明
                <textarea
                  rows={4}
                  value={editForm.note}
                  onChange={(event) =>
                    setEditForm({ ...editForm, note: event.target.value })
                  }
                />
              </label>
            </div>
            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setEditOpen(false)}
              >
                取消
              </button>
              <button
                className="primary-button"
                onClick={() => void saveEdit()}
              >
                保存修改
              </button>
            </div>
          </div>
        </div>
      )}
      {noticeOpen && (
        <div className="overlay" onMouseDown={() => setNoticeOpen(false)}>
          <div
            className="side-drawer"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">工作区提醒</span>
                <h3>通知</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setNoticeOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            {riskNodes.length ? riskNodes.map((node) => (
              <button className="drawer-note risk-button" key={node.id} onClick={() => { setSelectedId(node.id); setNoticeOpen(false) }}>
                {node.data.status === "blocked" ? <AlertTriangle size={16} /> : <Clock3 size={16} />}
                <div>
                  <strong>{node.data.status === "blocked" ? "节点处于阻塞" : "节点进行中"} · {node.data.title.replace("\n", " ")}</strong>
                  <span>{node.data.owner} · 截止 {node.data.due} · 已完成 {node.data.progress}%</span>
                </div>
              </button>
            )) : <div className="empty-state compact-empty">当前没有阻塞或进行中的节点</div>}
            <h4>最近状态变更</h4>
            {history.slice(0, 6).map((item) => (
              <div className="history-row" key={item.id}>
                <span
                  className="status-dot"
                  style={{ background: statusMeta[item.new_status].color }}
                />
                <div>
                  <strong>
                    {statusMeta[item.new_status].label} · {item.progress}%
                  </strong>
                  <span>
                    {item.changed_by} ·{" "}
                    {new Date(item.changed_at).toLocaleString("zh-CN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {activityOpen && (
        <div className="overlay" onMouseDown={() => setActivityOpen(false)}>
          <div
            className="activity-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">项目记录</span>
                <h3>最近动态</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setActivityOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            {history.length ? (
              history.map((item) => (
                <div className="history-row" key={item.id}>
                  <span className="activity-icon blue-bg">
                    <MessageSquareText size={14} />
                  </span>
                  <div>
                    <strong>
                      {item.changed_by} 更新为{" "}
                      {statusMeta[item.new_status].label}
                    </strong>
                    <span>
                      {item.note || "节点状态变更"} ·{" "}
                      {new Date(item.changed_at).toLocaleString("zh-CN")}
                    </span>
                  </div>
                  <b>{item.progress}%</b>
                </div>
              ))
            ) : (
              <div className="empty-state">暂无状态变更记录</div>
            )}
          </div>
        </div>
      )}
      {taskCenterOpen && (
        <div className="overlay" onMouseDown={() => setTaskCenterOpen(false)}>
          <div className="task-center-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title">
              <div>
                <span className="detail-kicker">{operatorName} · 当前操作人</span>
                <h3>我的任务</h3>
              </div>
              <button className="icon-button" onClick={() => setTaskCenterOpen(false)}><X size={17} /></button>
            </div>
            <div className="task-center-summary">
              <span>共 {myTasks.length} 项</span>
              <span className="task-center-risk">{myTasks.filter((task) => task.status === "blocked").length} 项阻塞</span>
              <span>{myTasks.filter((task) => task.status === "done").length} 项已完成</span>
            </div>
            <div className="task-center-list">
              {myTasks.length ? myTasks.map((task) => {
                const taskMeta = taskStatusMeta[task.status];
                return <button className="task-center-card" key={task.id} onClick={() => { setTaskCenterOpen(false); openTask(task); }}>
                  <div className="task-center-card-top"><strong>{task.title}</strong><span className="task-status-pill" style={{ color: taskMeta.color, background: `${taskMeta.color}15` }}>{taskMeta.label}</span></div>
                  <span>{currentProjectMeta.name} · {task.assignee_name || "待分配"}</span>
                  <div className="progress-track"><span style={{ width: `${task.progress}%`, background: taskMeta.color }} /></div>
                  <small>{task.progress}% · deadline {task.due_date || "未设置"}</small>
                </button>;
              }) : <div className="empty-state">当前操作人还没有分配到任务</div>}
            </div>
          </div>
        </div>
      )}
      {weeklyOpen && (
        <div className="overlay" onMouseDown={() => setWeeklyOpen(false)}>
          <div className="weekly-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title">
              <div><span className="detail-kicker">实时进度汇总</span><h3>周会工作台</h3></div>
              <div className="modal-title-actions"><button className="secondary-button" onClick={openWeeklyTask}><Send size={14} />下发任务</button><button className="secondary-button" onClick={() => openMeetingEditor()}><Plus size={14} />记录周会</button><button className="icon-button" onClick={() => setWeeklyOpen(false)}><X size={17} /></button></div>
            </div>
            <div className="weekly-toolbar"><label>周起始日<input type="date" value={weeklyWeekStart} onChange={(event) => { setWeeklyWeekStart(event.target.value); void loadWeeklySummary(event.target.value); }} /></label><button className="secondary-button" onClick={() => void loadWeeklySummary()}><Activity size={14} />刷新汇总</button><span>{weeklySummary?.week_start || weeklyWeekStart} 至 {weeklySummary?.week_end || ""}</span></div>
            {weeklyLoading && <div className="empty-state">正在汇总任务数据…</div>}
            {!weeklyLoading && weeklySummary && <>
              <div className="weekly-metric-grid">
                <div className="weekly-metric"><span>进行中任务</span><strong>{weeklySummary.in_progress_count}</strong><small>共 {weeklySummary.task_count} 项</small></div>
                <div className="weekly-metric"><span>本周到期</span><strong>{weeklySummary.due_this_week_count}</strong><small>需要在周会上确认</small></div>
                <div className="weekly-metric risk"><span>阻塞任务</span><strong>{weeklySummary.blocked_count}</strong><small>优先明确下一步动作</small></div>
                <div className="weekly-metric danger"><span>已逾期</span><strong>{weeklySummary.overdue_count}</strong><small>未完成且超过 deadline</small></div>
              </div>
              <div className="weekly-columns">
                <section className="weekly-section"><div className="weekly-section-heading"><div><span className="detail-kicker">任务清单</span><h4>本周需要同步</h4></div><span>{weeklySummary.tasks.length} 项</span></div><div className="weekly-task-list">{weeklySummary.tasks.length ? weeklySummary.tasks.map((task) => { const meta = taskStatusMeta[task.status]; const overdue = task.due_date && task.due_date < new Date().toISOString().slice(0, 10) && task.status !== "done"; return <div className="weekly-task-row" key={task.id}><div className="weekly-task-main"><strong>{task.title}</strong><span>{weeklyProjectNames.get(task.project_id) || "未知项目"} · {task.assignee_name || "待分配"}</span></div><span className="task-status-pill" style={{ color: meta.color, background: `${meta.color}15` }}>{overdue ? "已逾期" : meta.label}</span><b>{task.progress}%</b></div>; }) : <div className="compact-empty">当前周期没有任务</div>}</div></section>
                <section className="weekly-section"><div className="weekly-section-heading"><div><span className="detail-kicker">周会记录</span><h4>会议结论与行动项</h4></div><span>{weeklySummary.meetings.length} 次</span></div><div className="meeting-list">{weeklySummary.meetings.length ? weeklySummary.meetings.map((meeting) => <button className="meeting-card" key={meeting.id} onClick={() => openMeetingEditor(meeting)}><div><strong>{meeting.title}</strong><span>{meeting.created_by_name || "未记录人员"} · {meeting.status === "held" ? "已召开" : meeting.status === "archived" ? "已归档" : "草稿"}</span></div><ChevronDown size={15} /></button>) : <div className="compact-empty">还没有本周周会记录</div>}</div></section>
              </div>
            </>}
          </div>
        </div>
      )}
      {meetingEditorOpen && (
        <div className="overlay" onMouseDown={() => setMeetingEditorOpen(false)}>
          <div className="edit-modal meeting-editor-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><span className="detail-kicker">{editingMeeting ? "更新记录" : "新建记录"}</span><h3>{editingMeeting ? editingMeeting.title : "记录本周周会"}</h3></div><button className="icon-button" onClick={() => setMeetingEditorOpen(false)}><X size={17} /></button></div>
            <div className="form-grid"><label className="wide-field">会议标题<input autoFocus value={meetingForm.title} onChange={(event) => setMeetingForm({ ...meetingForm, title: event.target.value })} /></label><label>会议状态<select value={meetingForm.status} onChange={(event) => setMeetingForm({ ...meetingForm, status: event.target.value as WeeklyMeeting["status"] })}><option value="draft">草稿</option><option value="held">已召开</option><option value="archived">已归档</option></select></label><label className="wide-field">会议议程<textarea rows={3} placeholder="本周重点、需要产品经理决策的事项" value={meetingForm.agenda} onChange={(event) => setMeetingForm({ ...meetingForm, agenda: event.target.value })} /></label><label className="wide-field">会议纪要<textarea rows={4} placeholder="记录讨论过程和关键信息" value={meetingForm.notes} onChange={(event) => setMeetingForm({ ...meetingForm, notes: event.target.value })} /></label><label className="wide-field">会议决策<textarea rows={3} placeholder="明确通过、调整或延期的事项" value={meetingForm.decisions} onChange={(event) => setMeetingForm({ ...meetingForm, decisions: event.target.value })} /></label><label className="wide-field">后续行动项<textarea rows={3} placeholder="写清负责人、动作和 deadline" value={meetingForm.next_actions} onChange={(event) => setMeetingForm({ ...meetingForm, next_actions: event.target.value })} /></label></div>
            <div className="modal-actions"><button className="secondary-button" onClick={() => setMeetingEditorOpen(false)}>取消</button><button className="primary-button" onClick={() => void saveMeeting()}><Check size={14} />保存周会记录</button></div>
          </div>
        </div>
      )}
      {taskEditorOpen && (
        <div className="overlay" onMouseDown={() => setTaskEditorOpen(false)}>
          <div className="edit-modal task-editor-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title">
              <div>
                <span className="detail-kicker">{editingTask ? "更新执行任务" : "产品经理下发任务"}</span>
                <h3>{editingTask ? editingTask.title : weeklyTaskMode ? `新任务 · ${weeklyTaskNodes.find((node) => node.id === weeklyTaskNodeId)?.title.replace("\n", " ") || "未选择节点"}` : `新任务 · ${selectedNode?.data.title.replace("\n", " ") || "未选择节点"}`}</h3>
              </div>
              <button className="icon-button" onClick={() => setTaskEditorOpen(false)}><X size={17} /></button>
            </div>
            <div className="form-grid">
              {weeklyTaskMode && <>
                <label className="wide-field">所属项目<select value={weeklyTaskProjectId} onChange={(event) => { const projectId = event.target.value; setWeeklyTaskProjectId(projectId); void loadWeeklyTaskNodes(projectId); }}><option value="">请选择项目</option>{(weeklySummary?.projects || projectSummaries).map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label>
                <label className="wide-field">流程节点<select value={weeklyTaskNodeId} onChange={(event) => setWeeklyTaskNodeId(event.target.value)}><option value="">请选择流程节点</option>{weeklyTaskNodes.map((node) => <option value={node.id} key={node.id}>{node.title.replace("\n", " ")} · {node.kind}</option>)}</select></label>
              </>}
              <label className="wide-field">任务标题<input autoFocus value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} /></label>
              <label>负责人<select value={taskForm.assignee_id} onChange={(event) => setTaskForm({ ...taskForm, assignee_id: event.target.value })}><option value="">待分配</option>{members.map((member) => <option value={member.id} key={member.id}>{member.name} · {member.position}</option>)}</select></label>
              <label>优先级<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value as TaskPriority })}><option value="low">低</option><option value="normal">普通</option><option value="high">高</option><option value="urgent">紧急</option></select></label>
              <label>任务状态<select value={taskForm.status} onChange={(event) => setTaskForm({ ...taskForm, status: event.target.value as TaskStatus })}><option value="todo">待确认</option><option value="in_progress">进行中</option><option value="review">待验收</option><option value="blocked">阻塞</option><option value="done">已完成</option><option value="cancelled">已取消</option></select></label>
              <label>完成进度<input type="number" min="0" max="100" value={taskForm.progress} onChange={(event) => setTaskForm({ ...taskForm, progress: Math.max(0, Math.min(100, Number(event.target.value))) })} /></label>
              <label>计划开始<input type="date" value={taskForm.start_date} onChange={(event) => setTaskForm({ ...taskForm, start_date: event.target.value })} /></label>
              <label>截止日期<input type="date" value={taskForm.due_date} onChange={(event) => setTaskForm({ ...taskForm, due_date: event.target.value })} /></label>
              <label className="wide-field">任务说明<textarea rows={3} value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} /></label>
              <label className="wide-field">验收标准<textarea rows={3} placeholder="什么结果可以视为完成？" value={taskForm.acceptance_criteria} onChange={(event) => setTaskForm({ ...taskForm, acceptance_criteria: event.target.value })} /></label>
              <label className="wide-field">阻塞原因<textarea rows={2} placeholder="没有阻塞可留空" value={taskForm.blocked_reason} onChange={(event) => setTaskForm({ ...taskForm, blocked_reason: event.target.value })} /></label>
              <label className="wide-field">下一步动作<textarea rows={2} value={taskForm.next_action} onChange={(event) => setTaskForm({ ...taskForm, next_action: event.target.value })} /></label>
              {editingTask && <label className="wide-field">本次更新说明<textarea rows={2} placeholder="记录本次进度变化或周会结论" value={taskForm.update_note} onChange={(event) => setTaskForm({ ...taskForm, update_note: event.target.value })} /></label>}
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setTaskEditorOpen(false)}>取消</button>
              {editingTask?.status === "todo" && <button className="secondary-button" onClick={() => { void confirmTask(editingTask); setTaskEditorOpen(false); }}><CheckCircle2 size={14} />确认任务</button>}
              <button className="primary-button" onClick={() => void saveTask()}><Send size={14} />{editingTask ? "保存更新" : "下发任务"}</button>
            </div>
          </div>
        </div>
      )}
      {operatorOpen && (
        <div className="overlay" onMouseDown={() => setOperatorOpen(false)}>
          <div className="operator-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><span className="detail-kicker">内部协作</span><h3>切换当前操作人</h3></div><button className="icon-button" onClick={() => setOperatorOpen(false)}><X size={17} /></button></div>
            <p className="modal-description">不做登录和权限控制，仅用于记录任务下发、确认和进度更新由谁完成。</p>
            <div className="operator-list">{members.map((member) => <button className={`operator-option ${member.name === operatorName ? "selected" : ""}`} key={member.id} onClick={() => changeOperator(member.id)}><span className="mini-avatar">{member.name.slice(0, 1)}</span><span><strong>{member.name}</strong><small>{member.position}{member.manager_name ? ` · ${member.manager_name}组` : ""}</small></span>{member.name === operatorName && <CheckCircle2 size={15} />}</button>)}</div>
          </div>
        </div>
      )}
      {projectListOpen && (
        <div className="overlay" onMouseDown={() => setProjectListOpen(false)}>
          <div
            className="project-list-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">智能体数据组</span>
                <h3>我的项目</h3>
              </div>
              <div className="modal-title-actions">
                <button
                  className="secondary-button"
                  onClick={() => {
                    setCreateProjectOpen(true);
                    void loadMembers();
                  }}
                >
                  <Plus size={14} />
                  创建项目
                </button>
                <button
                  className="icon-button"
                  onClick={() => setProjectListOpen(false)}
                >
                  <X size={17} />
                </button>
              </div>
            </div>
            <div className="project-list">
              {projectSummaries.map((project) => (
                <div
                  className="project-card"
                  key={project.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setProjectListOpen(false);
                    setNav("项目总览");
                    void loadProject(project.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setProjectListOpen(false);
                      setNav("项目总览");
                      void loadProject(project.id);
                    }
                  }}
                >
                  <div className="project-card-top">
                    <span className={`project-status ${project.status}`}>
                      {project.status === "active" ? "进行中" : project.status}
                    </span>
                    <div className="project-card-actions">
                      <span>{project.owner}</span>
                      <button
                        className="icon-button project-delete-button"
                        title={`删除项目：${project.name}`}
                        aria-label={`删除项目：${project.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          void deleteProject(project);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <h4>{project.name}</h4>
                  <p>{project.description || "尚未填写项目说明"}</p>
                  <div className="project-card-foot">
                    <span>
                      {project.completed_count}/{project.node_count} 节点完成
                    </span>
                    <strong>{project.progress}%</strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${project.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {projectSummaries.length === 0 && (
              <div className="empty-state">还没有项目，先创建一个吧</div>
            )}
          </div>
        </div>
      )}
      {createProjectOpen && (
        <div
          className="overlay"
          onMouseDown={() => setCreateProjectOpen(false)}
        >
          <div
            className="edit-modal create-project-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">项目管理</span>
                <h3>创建项目</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setCreateProjectOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="form-grid">
              <label className="wide-field">
                项目名称
                <input
                  autoFocus
                  placeholder="例如：车控智能体 · 类型2 · 日语"
                  value={createProjectForm.name}
                  onChange={(event) =>
                    setCreateProjectForm({
                      ...createProjectForm,
                      name: event.target.value,
                    })
                  }
                />
              </label>
              <label className="wide-field">
                项目说明
                <textarea
                  rows={4}
                  placeholder="描述该项目的目标和交付范围"
                  value={createProjectForm.description}
                  onChange={(event) =>
                    setCreateProjectForm({
                      ...createProjectForm,
                      description: event.target.value,
                    })
                  }
                />
              </label>
              <label>
                项目负责人
                <select
                  value={createProjectForm.owner}
                  onChange={(event) =>
                    setCreateProjectForm({
                      ...createProjectForm,
                      owner: event.target.value,
                    })
                  }
                >
                  {members.map((member) => <option value={member.name} key={member.id}>{member.name} · {member.position}</option>)}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setCreateProjectOpen(false)}
              >
                取消
              </button>
              <button
                className="primary-button"
                onClick={() => void createProject()}
              >
                创建项目
              </button>
            </div>
          </div>
        </div>
      )}
      {editProjectOpen && (
        <div className="overlay" onMouseDown={() => setEditProjectOpen(false)}>
          <div
            className="edit-modal create-project-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">项目管理</span>
                <h3>编辑项目基本信息</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setEditProjectOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="form-grid">
              <label className="wide-field">
                项目名称
                <input
                  autoFocus
                  value={editProjectForm.name}
                  onChange={(event) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      name: event.target.value,
                    })
                  }
                />
              </label>
              <label className="wide-field">
                项目说明
                <textarea
                  rows={4}
                  value={editProjectForm.description}
                  onChange={(event) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      description: event.target.value,
                    })
                  }
                />
              </label>
              <label>
                项目负责人
                <select
                  value={editProjectForm.owner}
                  onChange={(event) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      owner: event.target.value,
                    })
                  }
                >
                  {members.map((member) => <option value={member.name} key={member.id}>{member.name} · {member.position}</option>)}
                </select>
              </label>
              <label>
                项目状态
                <select
                  value={editProjectForm.status}
                  onChange={(event) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      status: event.target.value,
                    })
                  }
                >
                  <option value="active">进行中</option>
                  <option value="archived">已归档</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setEditProjectOpen(false)}
              >
                取消
              </button>
              <button
                className="primary-button"
                onClick={() => void saveProjectEdit()}
              >
                保存修改
              </button>
            </div>
          </div>
        </div>
      )}
      {tagOpen && (
        <div className="overlay" onMouseDown={() => setTagOpen(false)}>
          <div className="edit-modal tag-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><span className="detail-kicker">{currentProjectMeta.name}</span><h3>项目标签</h3></div><button className="icon-button" onClick={() => setTagOpen(false)}><X size={17} /></button></div>
            <div className="tag-create-row"><input placeholder="输入新标签名称" value={newTag.name} onChange={(event) => setNewTag({ ...newTag, name: event.target.value })} /><input className="color-input" type="color" value={newTag.color} onChange={(event) => setNewTag({ ...newTag, color: event.target.value })} /><button className="primary-button" onClick={() => void createTag()}><Plus size={14} />添加</button></div>
            <div className="tag-list">{tags.length ? tags.map((tag) => <div className="tag-row" key={tag.id}><span className="tag-chip" style={{ color: tag.color, background: `${tag.color}15` }}>{tag.name}</span><button className="icon-button" title="删除标签" onClick={() => void deleteTag(tag)}><Trash2 size={14} /></button></div>) : <div className="empty-state">还没有项目标签</div>}</div>
          </div>
        </div>
      )}
      {memberOpen && (
        <div className="overlay" onMouseDown={() => setMemberOpen(false)}>
          <div className="member-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title">
              <div>
                <span className="detail-kicker">智能体数据组 · 全局成员目录</span>
                <h3>团队成员</h3>
              </div>
              <button className="icon-button" onClick={() => setMemberOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <p className="modal-description">成员在工作区内统一注册，创建项目时选择负责人；项目内所有链路节点默认跟随项目负责人。</p>
            <div className="member-summary">
              <div><strong>{members.filter((member) => member.position === "项目经理").length}</strong><span>项目经理</span></div>
              <div><strong>{members.filter((member) => member.position === "PE").length}</strong><span>PE</span></div>
              <div><strong>{members.filter((member) => member.position === "实习生").length}</strong><span>实习生</span></div>
            </div>
            <div className="member-tree">
              {members.filter((member) => member.position === "项目经理").map((manager) => (
                <div className="member-tree-group" key={manager.id}>
                  <div className="member-card manager-card">
                    <span className="member-avatar manager-avatar">{manager.name.slice(0, 1)}</span>
                    <div><strong>{manager.name}</strong><span>{manager.position} · {manager.assignment_role || "项目负责人"}</span></div>
                  </div>
                  <div className="member-children">
                    {members.filter((member) => member.manager_id === manager.id).map((pe) => (
                      <div className="member-tree-group" key={pe.id}>
                        <div className="member-card pe-card">
                          <span className="member-avatar pe-avatar">{pe.name.slice(0, 1)}</span>
                          <div><strong>{pe.name}</strong><span>{pe.position} · {pe.assignment_role || "项目成员"}</span></div>
                        </div>
                        <div className="member-children intern-list">
                          {members.filter((member) => member.manager_id === pe.id).map((intern) => (
                            <div className="member-card intern-card" key={intern.id}>
                              <span className="member-avatar intern-avatar">{intern.name.slice(0, 1)}</span>
                              <div><strong>{intern.name}</strong><span>{intern.position} · {intern.assignment_role || "项目成员"}</span></div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {!members.length && <div className="empty-state">全局成员目录暂为空</div>}
            </div>
            <div className="member-form-section">
              <div className="member-form-heading"><div><h4>注册全局成员</h4><span>新成员可被所有项目选择和分配任务</span></div><UserPlus size={17} /></div>
              <div className="form-grid">
                <label>
                  姓名
                  <input placeholder="例如：李四" value={memberForm.name} onChange={(event) => setMemberForm({ ...memberForm, name: event.target.value })} />
                </label>
                <label>
                  职位
                  <select value={memberForm.position} onChange={(event) => setMemberForm({ ...memberForm, position: event.target.value, assignment_role: event.target.value })}>
                    <option value="项目经理">项目经理</option>
                    <option value="PE">PE</option>
                    <option value="实习生">实习生</option>
                    <option value="项目成员">项目成员</option>
                  </select>
                </label>
                <label>
                  直属负责人
                  <select value={memberForm.manager_id} onChange={(event) => setMemberForm({ ...memberForm, manager_id: event.target.value })}>
                    <option value="">暂不设置</option>
                    {members.filter((member) => member.position !== "实习生").map((member) => <option value={member.id} key={member.id}>{member.name} · {member.position}</option>)}
                  </select>
                </label>
                <label>
                  项目角色
                  <input value={memberForm.assignment_role} onChange={(event) => setMemberForm({ ...memberForm, assignment_role: event.target.value })} />
                </label>
              </div>
              <div className="modal-actions">
                <button className="primary-button" onClick={() => void createMember()}><UserPlus size={14} />注册成员</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {nodeLibraryOpen && (
        <div className="overlay" onMouseDown={() => setNodeLibraryOpen(false)}>
          <div className="library-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><span className="detail-kicker">工作区资源</span><h3>节点库</h3></div><button className="icon-button" onClick={() => setNodeLibraryOpen(false)}><X size={17} /></button></div>
            <p className="modal-description">维护可复用的节点定义，也可以直接添加到当前项目流程。</p>
            <div className="form-grid library-form">
              <label className="wide-field">节点名称<input autoFocus placeholder="例如：语料抽样复核" value={nodeLibraryForm.title} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, title: event.target.value })} /></label>
              <label>节点类型<input value={nodeLibraryForm.kind} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, kind: event.target.value })} /></label>
              <label>默认负责人<input value={nodeLibraryForm.owner} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, owner: event.target.value })} /></label>
              <label>默认截止<input value={nodeLibraryForm.due} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, due: event.target.value })} /></label>
              <label>标签<input value={nodeLibraryForm.tag} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, tag: event.target.value })} /></label>
              <label className="wide-field">节点说明<textarea rows={2} value={nodeLibraryForm.note} onChange={(event) => setNodeLibraryForm({ ...nodeLibraryForm, note: event.target.value })} /></label>
            </div>
            <div className="modal-actions"><button className="secondary-button" onClick={() => { setEditingLibraryNode(null); setNodeLibraryForm({ title: "", kind: "自定义节点", owner: currentProjectMeta.owner || "待分配", due: "待设置", note: "", tag: "自定义" }); }}>清空</button><button className="primary-button" onClick={() => void saveNodeLibraryItem()}><Check size={14} />{editingLibraryNode ? "保存修改" : "创建节点模板"}</button></div>
            <div className="library-list">{nodeLibrary.length ? nodeLibrary.map((item) => <div className="library-card" key={item.id}><div className="library-card-main"><strong>{item.title}</strong><span>{item.kind} · {item.tag} · 默认负责人 {item.owner}</span><small>{item.note || "暂无节点说明"}</small></div><div className="library-card-actions"><button className="secondary-button" onClick={() => void addNodeFromLibrary(item)} disabled={!currentProjectId}>添加到项目</button><button className="icon-button" title="编辑节点模板" onClick={() => { setEditingLibraryNode(item); setNodeLibraryForm({ title: item.title, kind: item.kind, owner: item.owner, due: item.due, note: item.note, tag: item.tag }); }}><Settings2 size={14} /></button><button className="icon-button project-delete-button" title="删除节点模板" onClick={() => void deleteNodeLibraryItem(item)}><Trash2 size={14} /></button></div></div>) : <div className="empty-state">节点库还是空的，先创建一个节点模板</div>}</div>
          </div>
        </div>
      )}
      {templateLibraryOpen && (
        <div className="overlay" onMouseDown={() => setTemplateLibraryOpen(false)}>
          <div className="library-modal template-library-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><span className="detail-kicker">工作区资源 · {templateTargetProjectId ? "可套用到目标项目" : "当前项目"}</span><h3>流程模板库</h3></div><button className="icon-button" onClick={() => setTemplateLibraryOpen(false)}><X size={17} /></button></div>
            <p className="modal-description">模板支持分类、版本记录和逐节点编辑；新项目创建后可直接套用。</p>
            <div className="template-toolbar"><label>分类<select value={templateCategoryFilter} onChange={(event) => setTemplateCategoryFilter(event.target.value)}><option value="all">全部分类</option>{Array.from(new Set(workflowTemplates.map((template) => template.category))).map((category) => <option value={category} key={category}>{category}</option>)}</select></label><span>{workflowTemplates.length} 个模板</span></div>
            <div className="form-grid library-form"><label className="wide-field">模板名称<input placeholder="例如：多语种语料生产标准链路" value={templateForm.name} onChange={(event) => setTemplateForm({ ...templateForm, name: event.target.value })} /></label><label>模板分类<input placeholder="例如：语料生产" value={templateForm.category} onChange={(event) => setTemplateForm({ ...templateForm, category: event.target.value })} /></label><label className="wide-field">模板说明<textarea rows={2} placeholder="说明适用项目和关键质量门禁" value={templateForm.description} onChange={(event) => setTemplateForm({ ...templateForm, description: event.target.value })} /></label></div>
            <div className="template-mode-switch"><button className={templateComposerMode === "text" ? "active" : ""} onClick={() => switchTemplateComposerMode("text")}>文字编辑</button><button className={templateComposerMode === "graph" ? "active" : ""} onClick={() => { if (!editingTemplate) startGraphTemplate(); else switchTemplateComposerMode("graph"); }}>流程图编辑</button></div>
            <div className="modal-actions">{templateComposerMode === "text" ? <button className="primary-button" onClick={() => void (editingTemplate ? saveWorkflowTemplateEdits() : saveCurrentAsTemplate())}><Check size={14} />{editingTemplate ? `保存模板 V${editingTemplate.version + 1}` : "从当前项目保存模板"}</button> : <button className="primary-button" onClick={() => void (editingTemplate ? saveWorkflowTemplateEdits() : saveGraphTemplate())}><Check size={14} />{editingTemplate ? `保存模板 V${editingTemplate.version + 1}` : "保存图形模板"}</button>}{editingTemplate && <button className="secondary-button" onClick={() => { setEditingTemplate(null); setTemplateEditorNodes([]); setTemplateEditorEdges([]); setTemplateVersions([]); setTemplateComposerMode("text"); setTemplateForm({ name: "", description: "", category: "通用" }); }}>返回模板列表</button>}</div>
            {templateComposerMode === "graph" ? <>
              <div className="template-editor-heading"><div><span className="detail-kicker">可视化编排</span><h4>{editingTemplate ? `编辑模板 V${editingTemplate.version}` : "创建图形模板"}</h4></div><div className="library-card-actions"><button className="secondary-button" onClick={addTemplateGraphNode}><Plus size={13} />添加节点</button><button className="icon-button project-delete-button" title="删除选中节点" onClick={deleteSelectedTemplateGraphNode}><Trash2 size={14} /></button></div></div>
              <div className="template-graph-editor"><ReactFlow nodes={templateGraphNodes.map((node) => ({ ...node, selected: node.id === templateGraphSelectedId }))} edges={templateGraphEdges} nodeTypes={nodeTypes} onNodesChange={onTemplateGraphNodesChange} onEdgesChange={onTemplateGraphEdgesChange} onConnect={connectTemplateGraph} onNodeClick={(_, node) => setTemplateGraphSelectedId(node.id)} fitView><Background gap={18} size={1} color="#dfe5ee" /><Controls showInteractive={false} /></ReactFlow></div>
              {templateGraphSelectedId && <div className="template-graph-inspector"><span className="detail-kicker">选中节点</span><div className="form-grid"><label>节点名称<input value={templateGraphNodes.find((node) => node.id === templateGraphSelectedId)?.data.title || ""} onChange={(event) => updateSelectedTemplateGraphNode({ title: event.target.value })} /></label><label>节点类型<input value={templateGraphNodes.find((node) => node.id === templateGraphSelectedId)?.data.kind || ""} onChange={(event) => updateSelectedTemplateGraphNode({ kind: event.target.value })} /></label><label>标签<input value={templateGraphNodes.find((node) => node.id === templateGraphSelectedId)?.data.tag || ""} onChange={(event) => updateSelectedTemplateGraphNode({ tag: event.target.value })} /></label><label className="wide-field">节点说明<textarea rows={2} value={templateGraphNodes.find((node) => node.id === templateGraphSelectedId)?.data.note || ""} onChange={(event) => updateSelectedTemplateGraphNode({ note: event.target.value })} /></label></div></div>}
            </> : editingTemplate ? <>
              <div className="template-editor-heading"><div><span className="detail-kicker">V{editingTemplate.version} · {editingTemplate.category}</span><h4>模板内容编辑</h4></div><button className="secondary-button" onClick={addTemplateEditorNode}><Plus size={13} />添加节点</button></div>
              <div className="template-node-editor">{templateEditorNodes.map((node) => <div className="template-node-row" key={node.id}><input value={node.title} onChange={(event) => setTemplateEditorNodes((current) => current.map((item) => item.id === node.id ? { ...item, title: event.target.value } : item))} /><input value={node.kind} onChange={(event) => setTemplateEditorNodes((current) => current.map((item) => item.id === node.id ? { ...item, kind: event.target.value } : item))} /><input value={node.tag} onChange={(event) => setTemplateEditorNodes((current) => current.map((item) => item.id === node.id ? { ...item, tag: event.target.value } : item))} /><button className="icon-button project-delete-button" title="删除模板节点" onClick={() => deleteTemplateEditorNode(node.id)}><Trash2 size={14} /></button></div>)}</div>
              <div className="template-editor-heading"><div><span className="detail-kicker">依赖关系</span><h4>模板连线</h4></div><button className="secondary-button" onClick={() => { if (templateEditorNodes.length < 2) return; const source = templateEditorNodes[templateEditorNodes.length - 2].id; const target = templateEditorNodes[templateEditorNodes.length - 1].id; setTemplateEditorEdges((current) => [...current, { id: `draft-edge-${Date.now()}`, source, target, label: null, variant: "default" }]); }}><Plus size={13} />添加连线</button></div>
              <div className="template-edge-editor">{templateEditorEdges.map((edge) => <div className="template-edge-row" key={edge.id}><select value={edge.source} onChange={(event) => setTemplateEditorEdges((current) => current.map((item) => item.id === edge.id ? { ...item, source: event.target.value } : item))}>{templateEditorNodes.map((node) => <option value={node.id} key={node.id}>{node.title.replace("\n", " ")}</option>)}</select><span>→</span><select value={edge.target} onChange={(event) => setTemplateEditorEdges((current) => current.map((item) => item.id === edge.id ? { ...item, target: event.target.value } : item))}>{templateEditorNodes.map((node) => <option value={node.id} key={node.id}>{node.title.replace("\n", " ")}</option>)}</select><input placeholder="连线标签" value={edge.label || ""} onChange={(event) => setTemplateEditorEdges((current) => current.map((item) => item.id === edge.id ? { ...item, label: event.target.value } : item))} /><button className="icon-button project-delete-button" title="删除模板连线" onClick={() => setTemplateEditorEdges((current) => current.filter((item) => item.id !== edge.id))}><Trash2 size={14} /></button></div>)}</div>
              <div className="template-version-list"><div className="template-editor-heading"><div><span className="detail-kicker">版本历史</span><h4>变更记录</h4></div></div>{templateVersions.length ? templateVersions.map((version) => <div className="template-version-row" key={version.id}><strong>V{version.version}</strong><span>{version.node_count} 节点 · {version.edge_count} 连线</span><small>{version.change_note || "无说明"}</small><button className="secondary-button" disabled={version.version === editingTemplate.version} onClick={() => void restoreWorkflowTemplateVersion(version)}>{version.version === editingTemplate.version ? "当前版本" : "回滚"}</button></div>) : <div className="compact-empty">暂无版本记录</div>}</div>
            </> : <div className="library-list">{workflowTemplates.filter((template) => templateCategoryFilter === "all" || template.category === templateCategoryFilter).length ? workflowTemplates.filter((template) => templateCategoryFilter === "all" || template.category === templateCategoryFilter).map((template) => <div className="library-card" key={template.id}><div className="library-card-main"><strong>{template.name}</strong><span>{template.category} · V{template.version} · {template.node_count} 个节点 · {template.edge_count} 条连线</span><small>{template.description || "暂无模板说明"}</small></div><div className="library-card-actions"><button className="secondary-button" onClick={() => void editWorkflowTemplate(template)}>编辑</button><button className="primary-button" onClick={() => void applyWorkflowTemplate(template)} disabled={!templateTargetProjectId}>套用</button><button className="icon-button project-delete-button" title="删除流程模板" onClick={() => void deleteWorkflowTemplate(template)}><Trash2 size={14} /></button></div></div>) : <div className="empty-state">还没有符合条件的流程模板</div>}</div>}
          </div>
        </div>
      )}
      {calendarOpen && (
        <div className="overlay" onMouseDown={() => setCalendarOpen(false)}>
          <div
            className="side-drawer"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-title">
              <div>
                <span className="detail-kicker">{currentProjectMeta.name}</span>
                <h3>截止日历</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => setCalendarOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            {dueNodes.length ? (
              dueNodes.map((node) => (
                <button
                  className="calendar-row"
                  key={node.id}
                  onClick={() => {
                    setSelectedId(node.id);
                    setCalendarOpen(false);
                    setNav("项目总览");
                  }}
                >
                  <div className="calendar-date">
                    <strong>
                      {node.data.due.split("/")[1] ?? node.data.due}
                    </strong>
                    <span>
                      {node.data.due.split("/")[0]
                        ? `${node.data.due.split("/")[0]}月`
                        : "日期"}
                    </span>
                  </div>
                  <div>
                    <strong>{node.data.title.replace("\n", " ")}</strong>
                    <span>
                      {node.data.owner} · {statusMeta[node.data.status].label}
                    </span>
                  </div>
                  <ChevronDown size={14} />
                </button>
              ))
            ) : (
              <div className="empty-state">暂无已设置截止日期的节点</div>
            )}
          </div>
        </div>
      )}
      {boardOpen && (
        <div className="overlay" onMouseDown={() => setBoardOpen(false)}>
          <div className="board-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-title">
              <div>
                <span className="detail-kicker">项目经理视图</span>
                <h3>进度看板</h3>
              </div>
              <button className="icon-button" onClick={() => setBoardOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="board-summary">
              <span>共 {nodes.length} 个节点</span>
              <span><b className="green">{counts.done}</b> 已完成</span>
              <span><b className="blue">{counts.active}</b> 进行中</span>
              <span><b className="red-text">{counts.blocked}</b> 阻塞</span>
            </div>
            <div className="kanban-grid">
              {(["pending", "active", "blocked", "done"] as StepStatus[]).map((status) => (
                <section className="kanban-column" key={status}>
                  <div className="kanban-heading"><span className="status-dot" style={{ background: statusMeta[status].color }} /><strong>{statusMeta[status].label}</strong><b>{counts[status]}</b></div>
                  <div className="kanban-items">
                    {nodes.filter((node) => node.data.status === status).map((node) => (
                      <button className="kanban-card" key={node.id} onClick={() => { setSelectedId(node.id); setBoardOpen(false) }}>
                        <strong>{node.data.title.replace("\n", " ")}</strong>
                        <span>{node.data.owner} · {node.data.due}</span>
                        <div className="progress-track"><span style={{ width: node.data.progress + "%", background: statusMeta[status].color }} /></div>
                        <small>{node.data.progress}% 完成</small>
                      </button>
                    ))}
                    {!nodes.some((node) => node.data.status === status) && <div className="kanban-empty">暂无节点</div>}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
