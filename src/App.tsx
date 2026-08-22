import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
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
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Filter,
  FolderKanban,
  LayoutDashboard,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  Users,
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

const initialNodes: Node<StepData>[] = [
  {
    id: "seed",
    type: "step",
    position: { x: 40, y: 170 },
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
    position: { x: 290, y: 170 },
    data: {
      title: "语料泛化 Prompt\n设计",
      kind: "Prompt 工程",
      owner: "周宁",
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
    position: { x: 540, y: 170 },
    data: {
      title: "单点测试集\n验证与调优",
      kind: "人工测试",
      owner: "周宁",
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
    position: { x: 790, y: 170 },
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
    position: { x: 1040, y: 170 },
    data: {
      title: "专家质检\n3000 / 200 抽样",
      kind: "质量门禁",
      owner: "产品经理",
      due: "06/24",
      status: "pending",
      progress: 0,
      note: "等待送跑结果解析后，随机抽样 3000 条和 200 条进入质检。",
      tag: "质检",
    },
  },
  {
    id: "adjust",
    type: "step",
    position: { x: 790, y: 390 },
    data: {
      title: "依据问题微调\n生产 Prompt",
      kind: "迭代回路",
      owner: "周宁",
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
    position: { x: 1290, y: 170 },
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
    position: { x: 1540, y: 170 },
    data: {
      title: "结果解析与\n交付清洗",
      kind: "交付准备",
      owner: "林晓",
      due: "07/04",
      status: "pending",
      progress: 0,
      note: "全量结果解析为可交付数据集，完成格式、质量和重复项清洗。",
      tag: "交付",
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
function apiEdgeToFlowEdge(items: ApiProject["edges"]): Edge[] {
  return items.map((item) => ({
    id: item.id,
    source: item.source,
    target: item.target,
    type: "smoothstep",
    label: item.label ?? undefined,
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
  return (
    <div className={`step-node ${data.status} ${selected ? "selected" : ""}`}>
      <Handle type="target" position={Position.Left} />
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
    </div>
  );
}
const nodeTypes = { step: StepNode };

function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedId, setSelectedId] = useState("batch");
  const [filter, setFilter] = useState<"all" | StepStatus>("all");
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<"canvas" | "node" | null>(null);
  const [nav, setNav] = useState("项目总览");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [editForm, setEditForm] = useState<StepData | null>(null);
  const [projectListOpen, setProjectListOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tags, setTags] = useState<ProjectTag[]>([]);
  const [newTag, setNewTag] = useState({ name: "", color: "#2765e8" });
  const [projectSummaries, setProjectSummaries] = useState<ProjectSummary[]>(
    [],
  );
  const [createProjectForm, setCreateProjectForm] = useState({
    name: "",
    description: "",
    owner: "周宁",
  });
  const [editProjectForm, setEditProjectForm] = useState({
    name: "",
    description: "",
    owner: "周宁",
    status: "active",
  });
  const [currentProjectId, setCurrentProjectId] = useState("demo");
  const [currentProjectMeta, setCurrentProjectMeta] = useState({
    name: "车控智能体 · 类型1 · 英语",
    description: "中文种子语料本土化翻译与泛化，交付下游 TTS 音频合成训练数据",
    owner: "周宁",
    status: "active",
  });
  const selectedNode = nodes.find((node) => node.id === selectedId) ?? nodes[0];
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
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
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
        if (!silent) showToast("项目数据已刷新");
      } catch {
        if (!silent) showToast("API 未启动，当前保留页面数据");
      } finally {
        setLoading(false);
      }
    },
    [currentProjectId, setEdges, setNodes, showToast],
  );
  useEffect(() => {
    void loadProject(currentProjectId, true);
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
  const openProjectEdit = () => {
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
      setCreateProjectForm({ name: "", description: "", owner: "周宁" });
      showToast("项目已创建，请进入项目搭建流程");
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
        </nav>
        <div className="nav-label">管理</div>
        <nav>
          <button className="nav-item" onClick={() => handleNav("成员与权限")}>
            <Users size={17} />
            成员与权限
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
            onClick={() => showToast("当前登录：周宁")}
          >
            <div className="user-avatar">周</div>
            <div>
              <strong>周宁</strong>
              <span>项目成员</span>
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
                <div className="owner-avatar">周</div>
                <div>
                  <strong>周宁</strong>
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
                  <MiniMap
                    nodeColor={(node) =>
                      statusMeta[(node.data as StepData).status].color
                    }
                    maskColor="rgba(249,251,253,0.75)"
                  />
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
                  <span>周宁将节点标记为已完成</span>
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
                负责人
                <input
                  value={editForm.owner}
                  onChange={(event) =>
                    setEditForm({ ...editForm, owner: event.target.value })
                  }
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
                  onClick={() => setCreateProjectOpen(true)}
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
                <button
                  className="project-card"
                  key={project.id}
                  onClick={() => {
                    setProjectListOpen(false);
                    setNav("项目总览");
                    void loadProject(project.id);
                  }}
                >
                  <div className="project-card-top">
                    <span className={`project-status ${project.status}`}>
                      {project.status === "active" ? "进行中" : project.status}
                    </span>
                    <span>{project.owner}</span>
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
                </button>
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
                <input
                  value={createProjectForm.owner}
                  onChange={(event) =>
                    setCreateProjectForm({
                      ...createProjectForm,
                      owner: event.target.value,
                    })
                  }
                />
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
                <input
                  value={editProjectForm.owner}
                  onChange={(event) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      owner: event.target.value,
                    })
                  }
                />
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
