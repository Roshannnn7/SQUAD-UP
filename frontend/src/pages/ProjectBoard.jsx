import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import {
  ArrowLeft, Search, Plus, MessageSquare, CheckSquare, Clock, Trash2, Menu,
  Send, Check, GitBranch, GitCommit, GitPullRequest, Code2, Terminal, Download,
  FilePlus, Copy, RefreshCw, ExternalLink, GitMerge, FileCode, Settings, Edit3
} from 'lucide-react';
import { projectService } from '../services/projectService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

const COLUMN_COLORS = {
  todo: { label: 'To Do', dot: '#71717A' },
  inProgress: { label: 'In Progress', dot: '#F59E0B' },
  review: { label: 'In Review', dot: '#0A84FF' },
  done: { label: 'Done', dot: '#22C55E' },
};

const WORKSPACE_TABS = [
  { id: 'board', label: 'Board', icon: CheckSquare },
  { id: 'code', label: 'Code & Push', icon: Code2 },
  { id: 'prs', label: 'Pull Requests', icon: GitPullRequest },
  { id: 'commits', label: 'Commits', icon: GitCommit },
  { id: 'git', label: 'Git CLI & GitHub', icon: Terminal },
];

export default function ProjectBoard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('board');
  const [project, setProject] = useState(null);
  const [repo, setRepo] = useState(null);
  const [loading, setLoading] = useState(true);

  // Kanban states
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [draggedTask, setDraggedTask] = useState(null);
  const [draggedFrom, setDraggedFrom] = useState(null);

  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskCol, setNewTaskCol] = useState('todo');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newLabels, setNewLabels] = useState('feature');

  const [selectedTask, setSelectedTask] = useState(null);
  const [editingTask, setEditingTask] = useState(false);
  const [editTaskForm, setEditTaskForm] = useState({ title: '', description: '', priority: 'medium', assigneeId: '', dueDate: '', labels: '' });
  const [commentText, setCommentText] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');

  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: '', description: '', deadline: '', status: 'active' });
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);
  const [confirmDeleteFilePath, setConfirmDeleteFilePath] = useState('');

  // Code & Git states
  const [activeBranch, setActiveBranch] = useState('main');
  const [selectedFilePath, setSelectedFilePath] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [dirtyFiles, setDirtyFiles] = useState({}); // path -> content
  const [commitMessage, setCommitMessage] = useState('');
  const [pushing, setPushing] = useState(false);

  const [showNewBranchModal, setShowNewBranchModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchBase, setNewBranchBase] = useState('main');
  const [linkBranchToTaskId, setLinkBranchToTaskId] = useState('');

  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [newFileInitial, setNewFileInitial] = useState('');

  // Pull Requests states
  const [showCreatePR, setShowCreatePR] = useState(false);
  const [prTitle, setPrTitle] = useState('');
  const [prDesc, setPrDesc] = useState('');
  const [prSource, setPrSource] = useState('');
  const [prTarget, setPrTarget] = useState('main');
  const [prLinkedTasks, setPrLinkedTasks] = useState([]);
  const [selectedPR, setSelectedPR] = useState(null);
  const [prDiff, setPrDiff] = useState(null);
  const [prComment, setPrComment] = useState('');
  const [merging, setMerging] = useState(false);

  // GitHub Sync states
  const [githubInput, setGithubInput] = useState('');
  const [githubMeta, setGithubMeta] = useState(null);
  const [syncingGH, setSyncingGH] = useState(false);

  const { user, refreshUser } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const activeBranchRef = useRef('main');
  const repoReqSeqRef = useRef(0);

  const selectBranchState = useCallback((branchName) => {
    const next = branchName || 'main';
    activeBranchRef.current = next;
    setActiveBranch(next);
  }, []);

  const loadRepo = useCallback(async (branchOverride) => {
    const reqSeq = ++repoReqSeqRef.current;
    const requestedBranch = branchOverride || activeBranchRef.current;
    try {
      const r = await projectService.getRepo(id, requestedBranch);
      if (reqSeq !== repoReqSeqRef.current) return;
      setRepo(r);
      setGithubInput(r.githubUrl || '');
      const br = branchOverride || r.activeBranch || r.defaultBranch || 'main';
      selectBranchState(br);
      if (r.files?.length > 0) {
        setSelectedFilePath(prev => {
          const target = prev && r.files.some(f => f.path === prev) ? prev : (r.files.find(f => f.path === 'README.md')?.path || r.files[0].path);
          const found = r.files.find(f => f.path === target);
          setEditorContent(found?.content ?? '');
          return target;
        });
      }
      setSelectedPR(prev => (prev ? (r.pullRequests || []).find(p => p.id === prev.id) || null : null));
    } catch {
      // Non-fatal fallback
    }
  }, [id, selectBranchState]);

  const loadProject = useCallback(async () => {
    const reqSeq = ++repoReqSeqRef.current;
    try {
      const [projData, repoData] = await Promise.all([
        projectService.getById(id),
        projectService.getRepo(id),
      ]);
      if (reqSeq !== repoReqSeqRef.current) return;
      setProject(projData);
      setRepo(repoData);
      setGithubInput(repoData.githubUrl || '');
      selectBranchState(repoData.activeBranch || repoData.defaultBranch || 'main');
      if (repoData.files?.length > 0) {
        const first = repoData.files.find(f => f.path === 'README.md') || repoData.files[0];
        setSelectedFilePath(first.path);
        setEditorContent(first.content);
      }
    } catch (err) {
      toast(err.message || 'Could not load project workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast, selectBranchState]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  // Live Socket.IO workspace updates
  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join_project', id);

    const onProjectUpdated = (payload) => {
      if (payload?.projectId === id) {
        projectService.getById(id).then(setProject).catch(() => {});
      }
    };
    const onRepoUpdated = (payload) => {
      if (payload?.projectId === id) {
        loadRepo(activeBranchRef.current);
        projectService.getById(id).then(setProject).catch(() => {});
      }
    };

    socket.on('project:updated', onProjectUpdated);
    socket.on('repo:updated', onRepoUpdated);
    return () => {
      socket.emit('leave_project', id);
      socket.off('project:updated', onProjectUpdated);
      socket.off('repo:updated', onRepoUpdated);
    };
  }, [socket, id, loadRepo]);

  const handleSelectBranch = async (branchName) => {
    setDirtyFiles({});
    setCommitMessage('');
    selectBranchState(branchName);
    await loadRepo(branchName);
  };

  const handleSelectFile = (file) => {
    setSelectedFilePath(file.path);
    setEditorContent(dirtyFiles[file.path] !== undefined ? dirtyFiles[file.path] : file.content);
  };

  const handleEditorChange = (val) => {
    setEditorContent(val);
    if (!selectedFilePath) return;
    const orig = repo?.files?.find(f => f.path === selectedFilePath)?.content ?? '';
    setDirtyFiles(prev => {
      const next = { ...prev };
      if (val === orig) delete next[selectedFilePath];
      else next[selectedFilePath] = val;
      return next;
    });
  };

  const handleAddNewFile = (e) => {
    e.preventDefault();
    const clean = newFilePath.trim().replace(/^\/+/, '');
    if (!clean) return;
    setDirtyFiles(prev => ({ ...prev, [clean]: newFileInitial }));
    setRepo(prev => {
      if (!prev) return prev;
      const exists = (prev.files || []).some(f => f.path === clean);
      const nextFiles = exists ? prev.files : [...(prev.files || []), { path: clean, content: newFileInitial }];
      return { ...prev, files: nextFiles };
    });
    setSelectedFilePath(clean);
    setEditorContent(newFileInitial);
    setShowNewFileModal(false);
    setNewFilePath('');
    setNewFileInitial('');
    if (!commitMessage) setCommitMessage(`feat: add ${clean}`);
  };

  const handlePushCommit = async (e) => {
    e.preventDefault();
    const entries = Object.entries(dirtyFiles).map(([path, content]) => ({ path, content }));
    if (entries.length === 0) {
      toast('Edit or add a file first before committing.', 'warning');
      return;
    }
    const msg = commitMessage.trim() || `Update ${entries.map(x => x.path).join(', ')}`;
    setPushing(true);
    try {
      const res = await projectService.commitFiles(id, {
        branch: activeBranch,
        message: msg,
        files: entries,
      });
      repoReqSeqRef.current += 1;
      setRepo(res.data);
      setDirtyFiles({});
      setCommitMessage('');
      await refreshUser();
      toast(`Committed & pushed to ${activeBranch} (+15 XP)`, 'success');
    } catch (err) {
      toast(err.message || 'Commit push failed.', 'error');
    } finally {
      setPushing(false);
    }
  };

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    try {
      const res = await projectService.createBranch(id, {
        name: newBranchName.trim(),
        fromBranch: newBranchBase || activeBranch,
        taskId: linkBranchToTaskId || '',
      });
      repoReqSeqRef.current += 1;
      const createdBranch = res.activeBranch || newBranchName.trim();
      setRepo(res);
      setDirtyFiles({});
      setCommitMessage('');
      selectBranchState(createdBranch);
      if (res.files?.length > 0) {
        const match = res.files.find(f => f.path === selectedFilePath) || res.files[0];
        setSelectedFilePath(match.path);
        setEditorContent(match.content);
      }
      setShowNewBranchModal(false);
      setNewBranchName('');
      setLinkBranchToTaskId('');
      // Refresh project tasks without resetting activeBranch back to defaultBranch
      await projectService.getById(id).then(setProject).catch(() => {});
      toast(`Switched to new branch "${createdBranch}"`, 'success');
    } catch (err) {
      toast(err.message || 'Could not create branch.', 'error');
    }
  };

  const handleDeleteRepoFile = async (filePath) => {
    try {
      const res = await projectService.commitFiles(id, {
        branch: activeBranch,
        message: `chore: delete ${filePath}`,
        deletePaths: [filePath],
      });
      repoReqSeqRef.current += 1;
      setRepo(res.data);
      setDirtyFiles({});
      setConfirmDeleteFilePath('');
      const first = res.data.files?.[0];
      setSelectedFilePath(first?.path || '');
      setEditorContent(first?.content || '');
      toast(`Removed ${filePath} and pushed commit.`, 'info');
    } catch (err) {
      toast(err.message || 'Failed to delete file.', 'error');
    }
  };

  const openPullRequestCreator = (sourceOverride = '') => {
    const branches = repo?.branches || [];
    const defaultSrc = sourceOverride || branches.find(b => b.name !== (repo?.defaultBranch || 'main'))?.name || activeBranch;
    setPrSource(defaultSrc);
    setPrTarget(repo?.defaultBranch || 'main');
    setPrTitle('');
    setPrDesc('');
    setPrLinkedTasks([]);
    setShowCreatePR(true);
    if (defaultSrc && defaultSrc !== (repo?.defaultBranch || 'main')) {
      projectService.getDiff(id, defaultSrc, repo?.defaultBranch || 'main').then(setPrDiff).catch(() => {});
    }
  };

  const handleOpenPRDetail = async (pr) => {
    setSelectedPR(pr);
    try {
      const diff = await projectService.getDiff(id, pr.sourceBranch, pr.targetBranch);
      setPrDiff(diff);
    } catch {
      setPrDiff(null);
    }
  };

  const handleSubmitPR = async (e) => {
    e.preventDefault();
    if (!prTitle.trim() || !prSource || prSource === prTarget) {
      toast('Select different source and target branches and enter a title.', 'warning');
      return;
    }
    try {
      const res = await projectService.createPullRequest(id, {
        title: prTitle.trim(),
        description: prDesc.trim(),
        sourceBranch: prSource,
        targetBranch: prTarget,
        linkedTaskIds: prLinkedTasks,
      });
      setShowCreatePR(false);
      await loadRepo(activeBranch);
      await projectService.getById(id).then(setProject).catch(() => {});
      await handleOpenPRDetail(res.pr);
      setActiveTab('prs');
      toast(`Opened PR #${res.pr.number} (+15 XP)`, 'success');
    } catch (err) {
      toast(err.message || 'Could not create pull request.', 'error');
    }
  };

  const handleApprovePR = async (prId) => {
    try {
      const updatedRepo = await projectService.approvePullRequest(id, prId);
      setRepo(updatedRepo);
      const updatedPR = (updatedRepo.pullRequests || []).find(p => p.id === prId);
      if (updatedPR) setSelectedPR(updatedPR);
      toast('Review approval updated.', 'success');
    } catch (err) {
      toast(err.message || 'Could not approve PR.', 'error');
    }
  };

  const handleCommentPR = async (e) => {
    e.preventDefault();
    if (!selectedPR || !prComment.trim()) return;
    try {
      const updatedRepo = await projectService.commentPullRequest(id, selectedPR.id, prComment.trim());
      setRepo(updatedRepo);
      setPrComment('');
      const updatedPR = (updatedRepo.pullRequests || []).find(p => p.id === selectedPR.id);
      if (updatedPR) setSelectedPR(updatedPR);
    } catch (err) {
      toast(err.message || 'Could not post comment.', 'error');
    }
  };

  const handleMergePR = async (prId) => {
    setMerging(true);
    try {
      const res = await projectService.mergePullRequest(id, prId);
      repoReqSeqRef.current += 1;
      setRepo(res.data);
      setDirtyFiles({});
      setCommitMessage('');
      selectBranchState(res.data.activeBranch || 'main');
      await projectService.getById(id).then(setProject).catch(() => {});
      const updatedPR = (res.data.pullRequests || []).find(p => p.id === prId);
      if (updatedPR) setSelectedPR(updatedPR);
      await refreshUser();
      toast('Pull Request merged & linked tasks marked Done (+25 XP)', 'success');
    } catch (err) {
      toast(err.message || 'Merge failed.', 'error');
    } finally {
      setMerging(false);
    }
  };

  const handleSyncGitHub = async (e) => {
    e.preventDefault();
    if (!githubInput.trim()) return;
    setSyncingGH(true);
    try {
      const res = await projectService.syncGitHub(id, githubInput.trim());
      setRepo(res.repo);
      setGithubMeta(res.github);
      if (res.repo?.files?.length > 0) {
        const readme = res.repo.files.find(f => f.path === 'README.md');
        if (readme && selectedFilePath === 'README.md') setEditorContent(readme.content);
      }
      toast(`Synced repository ${res.github?.fullName || ''}`, 'success');
    } catch (err) {
      toast(err.message || 'Could not sync GitHub repository.', 'error');
    } finally {
      setSyncingGH(false);
    }
  };

  const copyText = async (text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} to clipboard`, 'success');
    } catch {
      toast('Clipboard permission unavailable in this browser context.', 'warning');
    }
  };

  // Kanban handlers
  const handleDragStart = (e, task, sourceCol) => {
    setDraggedTask(task);
    setDraggedFrom(sourceCol);
    e.dataTransfer.setData('text/plain', task.id);
  };

  const handleDrop = async (e, targetCol) => {
    e.preventDefault();
    if (!draggedTask || targetCol === draggedFrom) return;
    const taskId = draggedTask.id;
    setDraggedTask(null);
    setDraggedFrom(null);
    try {
      const res = await projectService.moveTask(project.id, taskId, targetCol);
      setProject(res.data);
      if (res.xpEarned > 0) {
        await refreshUser();
        toast(`Task completed! +${res.xpEarned} XP`, 'success');
      }
    } catch (err) {
      toast(err.message || 'Could not move task.', 'error');
    }
  };

  const openAddTaskModal = (colKey = 'todo') => {
    setNewTaskCol(colKey);
    setNewAssigneeId(user?.id || '');
    setShowAddTask(true);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const labels = newLabels.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      const updated = await projectService.addTask(project.id, {
        title: newTitle.trim(),
        description: newDesc.trim(),
        columnKey: newTaskCol,
        priority: newPriority,
        assigneeId: newAssigneeId || user?.id,
        dueDate: newDueDate,
        labels,
      });
      setProject(updated);
      setShowAddTask(false);
      setNewTitle('');
      setNewDesc('');
      setNewDueDate('');
      await refreshUser();
      toast('Task added (+10 XP)', 'success');
    } catch (err) {
      toast(err.message || 'Could not create task.', 'error');
    }
  };

  const handleMoveFromModal = async (task, toColumn) => {
    try {
      const res = await projectService.moveTask(project.id, task.id, toColumn);
      setProject(res.data);
      const allCols = Object.values(res.data.columns || {}).flat();
      setSelectedTask(allCols.find(t => t.id === task.id) || null);
      if (res.xpEarned > 0) {
        await refreshUser();
        toast(`Task completed (+${res.xpEarned} XP)`, 'success');
      }
    } catch (err) {
      toast(err.message || 'Failed to update status.', 'error');
    }
  };

  const handleToggleChecklist = async (task, idx) => {
    const nextChecklist = (task.checklist || []).map((item, i) => i === idx ? { ...item, done: !item.done } : item);
    try {
      const updated = await projectService.updateTask(project.id, task.id, { checklist: nextChecklist });
      setProject(updated);
      const allCols = Object.values(updated.columns || {}).flat();
      setSelectedTask(allCols.find(t => t.id === task.id) || null);
    } catch (err) {
      toast(err.message || 'Could not update checklist.', 'error');
    }
  };

  const handleAddChecklistItem = async (task) => {
    if (!newChecklistItem.trim()) return;
    const nextChecklist = [...(task.checklist || []), { text: newChecklistItem.trim(), done: false }];
    try {
      const updated = await projectService.updateTask(project.id, task.id, { checklist: nextChecklist });
      setProject(updated);
      setNewChecklistItem('');
      const allCols = Object.values(updated.columns || {}).flat();
      setSelectedTask(allCols.find(t => t.id === task.id) || null);
    } catch (err) {
      toast(err.message || 'Could not add checklist step.', 'error');
    }
  };

  const handleAddComment = async (task) => {
    if (!commentText.trim()) return;
    try {
      const updated = await projectService.addTaskComment(project.id, task.id, commentText.trim());
      setProject(updated);
      setCommentText('');
      const allCols = Object.values(updated.columns || {}).flat();
      setSelectedTask(allCols.find(t => t.id === task.id) || null);
    } catch (err) {
      toast(err.message || 'Could not post comment.', 'error');
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      const updated = await projectService.deleteTask(project.id, taskId);
      setProject(updated);
      setSelectedTask(null);
      setEditingTask(false);
      toast('Task deleted.', 'info');
    } catch (err) {
      toast(err.message || 'Could not delete task.', 'error');
    }
  };

  const openTaskModal = (task) => {
    setSelectedTask(task);
    setEditingTask(false);
    setEditTaskForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'medium',
      assigneeId: task.assigneeId || '',
      dueDate: task.dueDate || '',
      labels: (task.labels || []).join(', '),
    });
  };

  const handleSaveTaskEdits = async (e) => {
    e.preventDefault();
    if (!selectedTask || !editTaskForm.title.trim()) return;
    try {
      const updated = await projectService.updateTask(project.id, selectedTask.id, {
        title: editTaskForm.title.trim(),
        description: editTaskForm.description.trim(),
        priority: editTaskForm.priority,
        assigneeId: editTaskForm.assigneeId,
        dueDate: editTaskForm.dueDate,
        labels: editTaskForm.labels.split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
      });
      setProject(updated);
      const allCols = Object.values(updated.columns || {}).flat();
      setSelectedTask(allCols.find(t => t.id === selectedTask.id) || null);
      setEditingTask(false);
      toast('Task updated.', 'success');
    } catch (err) {
      toast(err.message || 'Could not update task.', 'error');
    }
  };

  const openProjectSettingsModal = () => {
    if (!project) return;
    setProjectForm({
      name: project.name || '',
      description: project.description || '',
      deadline: project.deadline || '',
      status: project.status || 'active',
    });
    setConfirmDeleteProject(false);
    setShowProjectSettings(true);
  };

  const handleSaveProjectSettings = async (e) => {
    e.preventDefault();
    if (!projectForm.name.trim()) return;
    try {
      const updated = await projectService.update(project.id, projectForm);
      setProject(updated);
      setShowProjectSettings(false);
      toast('Project settings saved.', 'success');
    } catch (err) {
      toast(err.message || 'Could not update project.', 'error');
    }
  };

  const handleDeleteProject = async () => {
    try {
      await projectService.remove(project.id);
      toast('Project deleted.', 'info');
      navigate('/projects');
    } catch (err) {
      toast(err.message || 'Could not delete project.', 'error');
    }
  };

  const openBranchModalForTask = (task) => {
    const slugTitle = task.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
    setNewBranchName(`feat/${slugTitle || 'task'}`);
    setNewBranchBase(repo?.defaultBranch || 'main');
    setLinkBranchToTaskId(task.id);
    setSelectedTask(null);
    setShowNewBranchModal(true);
    setActiveTab('code');
  };

  const openPRCount = (repo?.pullRequests || []).filter(p => p.status === 'open').length;
  const dirtyCount = Object.keys(dirtyFiles).length;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 48, minHeight: '100vh', display: 'flex', flexDirection: 'column', maxWidth: '1320px' }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>{project?.name || 'Workspace'}</span>
          <div style={{ width: 34 }} />
        </div>

        {loading ? (
          <Skeleton height={480} borderRadius={10} />
        ) : !project ? (
          <div className="card" style={{ padding: 40, textAlign: 'center', maxWidth: 520, margin: '40px auto' }}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, marginBottom: 8 }}>Project not found</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 18 }}>
              This project may have been deleted or moved.
            </p>
            <Link to="/projects" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              Back to Projects
            </Link>
          </div>
        ) : (
          <>
            {/* Header */}
            <div style={{ marginBottom: 18 }}>
              <Link to={`/squads/${project.squadId}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', textDecoration: 'none', fontWeight: 500, fontSize: '0.82rem', marginBottom: 10 }}>
                <ArrowLeft size={14} /> {project.squadName}
              </Link>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                    <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.5rem', color: 'var(--text-primary)', margin: 0 }}>{project.name}</h1>
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: '0.74rem',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                      padding: '2px 8px', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)',
                    }}>
                      {project.progress}% complete
                    </span>
                    {project.hackathonId && (
                      <Link to={`/hackathons/${project.hackathonId}`} style={{
                        fontSize: '0.74rem', fontWeight: 500, color: 'var(--primary)',
                        background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                        padding: '2px 8px', borderRadius: 'var(--radius-sm)', textDecoration: 'none',
                      }}>
                        Hackathon Project →
                      </Link>
                    )}
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                    {project.description || 'Shared workspace with Kanban sprint board, Git repository, and Pull Requests.'}
                    {project.deadline && ` · Due ${project.deadline}`}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="avatar-stack">
                    {(project.squadMembers || []).slice(0, 4).map((u) => <Avatar key={u.id} user={u} size={28} />)}
                  </div>
                  {repo && (
                    <a
                      href={projectService.getZipDownloadUrl(project.id, activeBranch)}
                      className="btn btn-outline btn-sm"
                      style={{ textDecoration: 'none' }}
                      title={`Download ${activeBranch}.zip`}
                    >
                      <Download size={14} /> ZIP
                    </a>
                  )}
                  <button onClick={() => openAddTaskModal('todo')} className="btn btn-primary btn-sm">
                    <Plus size={14} /> New Task
                  </button>
                  <button onClick={openProjectSettingsModal} className="btn btn-outline btn-sm" title="Project Settings" aria-label="Project Settings">
                    <Settings size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Workspace Navigation Tabs */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 12, marginBottom: 20, borderBottom: '1px solid var(--border-color)',
              paddingBottom: 10, flexWrap: 'wrap',
            }}>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {WORKSPACE_TABS.map(tab => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 7,
                        padding: '7px 12px', borderRadius: 'var(--radius-sm)',
                        border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                        background: active ? 'var(--bg-tertiary)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontWeight: active ? 600 : 500, fontSize: '0.84rem',
                      }}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                      {tab.id === 'prs' && openPRCount > 0 && (
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', padding: '0 6px', borderRadius: 4, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                          {openPRCount}
                        </span>
                      )}
                      {tab.id === 'code' && dirtyCount > 0 && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--warning)', fontWeight: 600 }}>● {dirtyCount}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {repo && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <GitBranch size={13} /> {activeBranch}
                  </span>
                </div>
              )}
            </div>

            {/* ================= TAB 1: KANBAN BOARD ================= */}
            {activeTab === 'board' && (
              <>
                <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: 260 }}>
                    <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      className="input"
                      placeholder="Filter tasks..."
                      style={{ paddingLeft: 34, height: 34, fontSize: '0.84rem' }}
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    className="input"
                    style={{ width: 150, height: 34, fontSize: '0.84rem', padding: '0 10px' }}
                    value={priorityFilter}
                    onChange={e => setPriorityFilter(e.target.value)}
                  >
                    <option value="all">All priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'start', paddingBottom: 12 }}>
                  {Object.entries(project.columns || {}).map(([colKey, rawTasks]) => {
                    const tasks = rawTasks.filter(t => {
                      const q = search.trim().toLowerCase();
                      const matchSearch = !q || t.title.toLowerCase().includes(q) || (t.labels || []).some(l => l.toLowerCase().includes(q));
                      const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;
                      return matchSearch && matchPriority;
                    });

                    return (
                      <div
                        key={colKey}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDrop(e, colKey)}
                        style={{
                          minHeight: 220,
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 'var(--radius-lg)',
                          display: 'flex', flexDirection: 'column',
                          maxHeight: '70vh',
                        }}
                      >
                        <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLUMN_COLORS[colKey].dot }} />
                            <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                              {COLUMN_COLORS[colKey].label}
                            </h3>
                          </div>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {tasks.length}
                          </span>
                        </div>

                        <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', flex: 1 }} className="no-scrollbar">
                          {tasks.map(task => (
                            <div
                              key={task.id}
                              draggable
                              onDragStart={e => handleDragStart(e, task, colKey)}
                              onClick={() => openTaskModal(task)}
                              className={`kanban-card priority-${task.priority}`}
                              style={{ padding: 12, borderRadius: 'var(--radius-md)', cursor: 'pointer', background: 'var(--bg-primary)' }}
                            >
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                                {(task.labels || []).map(lbl => (
                                  <span key={lbl} className="skill-tag" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>{lbl}</span>
                                ))}
                                {task.branchName && (
                                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', padding: '1px 6px', borderRadius: 4, background: 'var(--bg-tertiary)', color: 'var(--primary)', border: '1px solid var(--border-color)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <GitBranch size={10} /> {task.branchName}
                                  </span>
                                )}
                                {task.prNumber > 0 && (
                                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', padding: '1px 6px', borderRadius: 4, background: 'var(--bg-tertiary)', color: 'var(--secondary)', border: '1px solid var(--border-color)' }}>
                                    PR #{task.prNumber}
                                  </span>
                                )}
                              </div>

                              <h4 style={{ fontWeight: 500, fontSize: '0.88rem', color: 'var(--text-primary)', marginBottom: 8, lineHeight: 1.4 }}>{task.title}</h4>

                              {task.checklist && task.checklist.length > 0 && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
                                  <CheckSquare size={12} /> {task.checklist.filter(c => c.done).length}/{task.checklist.length}
                                </div>
                              )}

                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border-color)' }}>
                                <Avatar user={task.assignee} size={22} />
                                <div style={{ display: 'flex', gap: 10, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                                  {task.comments > 0 && (
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><MessageSquare size={12} /> {task.comments}</span>
                                  )}
                                  {task.dueDate && (
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontFamily: 'var(--font-mono)' }}>
                                      <Clock size={12} /> {task.dueDate}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}

                          <button
                            onClick={() => openAddTaskModal(colKey)}
                            style={{
                              background: 'transparent', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)',
                              padding: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                              color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer',
                            }}
                          >
                            <Plus size={13} /> Add task
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* ================= TAB 2: CODE & PUSH ================= */}
            {activeTab === 'code' && repo && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Repo Toolbar */}
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
                  background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '10px 14px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <GitBranch size={15} color="var(--text-secondary)" />
                    <select
                      className="input"
                      style={{ width: 'auto', minWidth: 160, height: 32, padding: '0 10px', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}
                      value={activeBranch}
                      onChange={e => handleSelectBranch(e.target.value)}
                    >
                      {(repo.branches || []).map(b => (
                        <option key={b.name} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                    <button onClick={() => { setNewBranchBase(activeBranch); setNewBranchName(''); setLinkBranchToTaskId(''); setShowNewBranchModal(true); }} className="btn btn-outline btn-sm">
                      <Plus size={13} /> New Branch
                    </button>
                    <button onClick={() => setShowNewFileModal(true)} className="btn btn-outline btn-sm">
                      <FilePlus size={13} /> New File
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {activeBranch !== (repo.defaultBranch || 'main') && (
                      <button onClick={() => openPullRequestCreator(activeBranch)} className="btn btn-outline btn-sm">
                        <GitPullRequest size={13} /> Open Pull Request
                      </button>
                    )}
                    <button onClick={() => copyText(repo.gitCloneUrl, 'Git clone URL')} className="btn btn-ghost btn-sm" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', border: '1px solid var(--border-color)' }}>
                      <Copy size={12} /> Clone URL
                    </button>
                  </div>
                </div>

                {/* Split Explorer + Editor */}
                <div style={{
                  display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 14,
                  minHeight: 460,
                }} className="squad-detail-grid-2">
                  {/* File Tree */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: 10, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ padding: '4px 8px 8px', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Files ({(repo.files || []).length})
                    </div>
                    {(repo.files || []).map(f => {
                      const isActive = selectedFilePath === f.path;
                      const isDirty = dirtyFiles[f.path] !== undefined;
                      return (
                        <div
                          key={f.path}
                          onClick={() => handleSelectFile(f)}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6,
                            padding: '6px 8px', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                            background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                            color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                            fontSize: '0.8rem', fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <FileCode size={13} color="var(--text-muted)" />
                            {f.path}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {isDirty && <span style={{ color: 'var(--warning)', fontSize: '0.7rem' }}>●</span>}
                            {(repo.files || []).length > 1 && (
                              <button
                                onClick={(e) => { e.stopPropagation(); setConfirmDeleteFilePath(f.path); }}
                                title="Delete file"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2 }}
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Code Editor + Commit Push Bar */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {selectedFilePath || 'No file selected'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {dirtyCount > 0 ? `${dirtyCount} file(s) modified` : 'Clean working tree'}
                      </span>
                    </div>

                    <textarea
                      value={editorContent}
                      onChange={e => handleEditorChange(e.target.value)}
                      spellCheck={false}
                      style={{
                        flex: 1, minHeight: 330, width: '100%', padding: 16,
                        background: 'var(--bg-primary)', color: 'var(--text-primary)',
                        border: 'none', outline: 'none', resize: 'vertical',
                        fontFamily: 'var(--font-mono)', fontSize: '0.84rem', lineHeight: 1.6,
                      }}
                    />

                    <form onSubmit={handlePushCommit} style={{ padding: 12, borderTop: '1px solid var(--border-color)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <input
                        className="input"
                        placeholder={`Commit message to push to ${activeBranch} (e.g. feat: implement auth route)`}
                        style={{ flex: 1, minWidth: 240, height: 36, fontSize: '0.84rem' }}
                        value={commitMessage}
                        onChange={e => setCommitMessage(e.target.value)}
                      />
                      <button type="submit" disabled={pushing || dirtyCount === 0} className="btn btn-primary btn-sm">
                        <GitCommit size={14} /> {pushing ? 'Pushing...' : `Commit & Push (${activeBranch})`}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 3: PULL REQUESTS ================= */}
            {activeTab === 'prs' && repo && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                      Pull Requests ({(repo.pullRequests || []).length})
                    </h2>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Review line-by-line code diffs across squad branches and merge into main.</p>
                  </div>
                  <button onClick={() => openPullRequestCreator()} className="btn btn-primary btn-sm" disabled={(repo.branches || []).length < 2}>
                    <GitPullRequest size={14} /> New Pull Request
                  </button>
                </div>

                {(repo.branches || []).length < 2 && (
                  <div className="card" style={{ padding: 20, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Only the <code style={{ fontFamily: 'var(--font-mono)' }}>main</code> branch exists right now. Create a feature branch from <strong>Code & Push</strong> (or via <code style={{ fontFamily: 'var(--font-mono)' }}>git checkout -b feat/... && git push</code>) to open your first Pull Request.
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: selectedPR ? '320px minmax(0, 1fr)' : '1fr', gap: 16 }} className="squad-detail-grid-2">
                  {/* PR List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(repo.pullRequests || []).map(pr => (
                      <div
                        key={pr.id}
                        onClick={() => handleOpenPRDetail(pr)}
                        className="card"
                        style={{
                          padding: 14, cursor: 'pointer',
                          borderColor: selectedPR?.id === pr.id ? 'var(--primary)' : 'var(--border-color)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>#{pr.number}</span>
                          <span style={{
                            fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', borderRadius: 4,
                            background: 'var(--bg-tertiary)',
                            color: pr.status === 'merged' ? 'var(--secondary)' : 'var(--primary)',
                            border: '1px solid var(--border-color)',
                          }}>
                            {pr.status}
                          </span>
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 4 }}>{pr.title}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {pr.sourceBranch} → {pr.targetBranch} · {pr.authorName}
                        </div>
                      </div>
                    ))}
                    {(repo.pullRequests || []).length === 0 && (
                      <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                        No pull requests opened yet.
                      </div>
                    )}
                  </div>

                  {/* PR Detail & Diff Reviewer */}
                  {selectedPR && (
                    <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, paddingBottom: 14, borderBottom: '1px solid var(--border-color)' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: '0.9rem' }}>#{selectedPR.number}</span>
                            <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.15rem', margin: 0 }}>{selectedPR.title}</h3>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {selectedPR.authorName} wants to merge <code style={{ fontFamily: 'var(--font-mono)' }}>{selectedPR.sourceBranch}</code> into <code style={{ fontFamily: 'var(--font-mono)' }}>{selectedPR.targetBranch}</code> · {(selectedPR.approvals || []).length} approval(s)
                          </div>
                          {selectedPR.description && <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 8 }}>{selectedPR.description}</p>}
                        </div>

                        <div style={{ display: 'flex', gap: 8 }}>
                          {selectedPR.status === 'open' && (
                            <>
                              <button onClick={() => handleApprovePR(selectedPR.id)} className="btn btn-outline btn-sm">
                                <Check size={13} /> {(selectedPR.approvals || []).includes(user?.id) ? 'Approved' : 'Approve'}
                              </button>
                              <button onClick={() => handleMergePR(selectedPR.id)} disabled={merging} className="btn btn-primary btn-sm">
                                <GitMerge size={13} /> {merging ? 'Merging...' : 'Merge PR'}
                              </button>
                            </>
                          )}
                          {selectedPR.status === 'merged' && (
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--secondary)' }}>
                              Merged by {selectedPR.mergedBy}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Diff View */}
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
                          <span>File Changes</span>
                          {prDiff && (
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {prDiff.filesChanged} file(s) · +{prDiff.totalAdditions} / -{prDiff.totalDeletions}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {prDiff?.files?.length === 0 && (
                            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No file differences between these branches.</p>
                          )}
                          {(prDiff?.files || []).map(f => (
                            <div key={f.path} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
                              <div style={{ padding: '6px 12px', background: 'var(--bg-tertiary)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between' }}>
                                <span>{f.path}</span>
                                <span style={{ color: 'var(--text-muted)' }}>{f.status} (+{f.additions} / -{f.deletions})</span>
                              </div>
                              <div style={{ background: 'var(--bg-primary)', maxHeight: 240, overflowY: 'auto', fontFamily: 'var(--font-mono)', fontSize: '0.76rem', lineHeight: 1.55 }}>
                                {f.lines.map((line, li) => (
                                  <div
                                    key={li}
                                    style={{
                                      padding: '1px 12px',
                                      whiteSpace: 'pre-wrap',
                                      background: line.type === 'add' ? 'rgba(34,197,94,0.12)' : line.type === 'del' ? 'rgba(239,68,68,0.12)' : 'transparent',
                                      color: line.type === 'add' ? 'var(--secondary)' : line.type === 'del' ? 'var(--accent)' : 'var(--text-secondary)',
                                    }}
                                  >
                                    {line.type === 'add' ? '+ ' : line.type === 'del' ? '- ' : '  '}{line.text}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Review Comments */}
                      <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>Review Discussion</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                          {(selectedPR.comments || []).map(c => (
                            <div key={c.id} style={{ padding: '8px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{c.authorName}</div>
                              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{c.body}</div>
                            </div>
                          ))}
                        </div>
                        <form onSubmit={handleCommentPR} style={{ display: 'flex', gap: 8 }}>
                          <input className="input" placeholder="Leave a code review comment..." style={{ height: 36, fontSize: '0.84rem' }} value={prComment} onChange={e => setPrComment(e.target.value)} />
                          <button type="submit" className="btn btn-outline btn-sm">Comment</button>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 4: COMMITS ================= */}
            {activeTab === 'commits' && repo && (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.98rem' }}>Commit History ({(repo.commits || []).length})</h2>
                  <button onClick={() => loadRepo(activeBranch)} className="btn btn-ghost btn-sm"><RefreshCw size={13} /> Refresh</button>
                </div>
                <div>
                  {(repo.commits || []).map((c, idx) => (
                    <div
                      key={c.id}
                      style={{
                        padding: '14px 18px',
                        borderBottom: idx < repo.commits.length - 1 ? '1px solid var(--border-color)' : 'none',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 4 }}>{c.message}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{c.authorName}</span>
                          <span>·</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>{c.branch}</span>
                          <span>·</span>
                          <span>{c.relativeTime || 'just now'}</span>
                          <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', background: 'var(--bg-tertiary)', padding: '1px 6px', borderRadius: 4, border: '1px solid var(--border-color)' }}>
                            {c.source}
                          </span>
                        </div>
                        {(c.changes || []).length > 0 && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                            {c.changes.slice(0, 6).map((ch, ci) => (
                              <span key={ci} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', padding: '1px 6px', borderRadius: 4, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: ch.status === 'added' ? 'var(--secondary)' : ch.status === 'deleted' ? 'var(--accent)' : 'var(--text-secondary)' }}>
                                {ch.status[0].toUpperCase()} {ch.path}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--primary)', background: 'var(--bg-tertiary)', padding: '3px 8px', borderRadius: 4, border: '1px solid var(--border-color)' }}>
                        {c.shortHash}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 5: GIT CLI & GITHUB ================= */}
            {activeTab === 'git' && repo && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
                {/* Local Git Push / Pull Card */}
                <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', marginBottom: 4 }}>
                      SquadUp Git Remote (Clone & Push)
                    </h2>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      Work locally in VS Code or your terminal and push directly to this repository. Pushed commits and branches appear immediately in Code & Pull Requests.
                    </p>
                  </div>

                  <div>
                    <div className="form-label">Clone repository</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <code style={{ flex: 1, padding: '8px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', overflowX: 'auto', whiteSpace: 'nowrap' }}>
                        git clone {repo.gitCloneUrl}
                      </code>
                      <button onClick={() => copyText(`git clone ${repo.gitCloneUrl}`, 'Clone command')} className="btn btn-outline btn-sm">
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="form-label">Push from an existing local folder</div>
                    <pre style={{ padding: 12, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-secondary)', overflowX: 'auto', lineHeight: 1.6 }}>
{`git remote add squadup ${repo.gitCloneUrl}
git checkout -b feat/my-feature
git add .
git commit -m "feat: build component"
git push -u squadup feat/my-feature`}
                    </pre>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <a href={projectService.getZipDownloadUrl(project.id, activeBranch)} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                      <Download size={14} /> Download {activeBranch}.zip
                    </a>
                    <button onClick={() => loadRepo(activeBranch)} className="btn btn-ghost btn-sm">
                      <RefreshCw size={14} /> Check for new pushes
                    </button>
                  </div>
                </div>

                {/* External GitHub Sync Card */}
                <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', marginBottom: 4 }}>
                      Connect External GitHub Repository
                    </h2>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      Link a public GitHub repository to import its README and view live stars and recent commits right inside SquadUp.
                    </p>
                  </div>

                  <form onSubmit={handleSyncGitHub} style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="url"
                      className="input"
                      placeholder="https://github.com/owner/repository"
                      value={githubInput}
                      onChange={e => setGithubInput(e.target.value)}
                      required
                    />
                    <button type="submit" disabled={syncingGH} className="btn btn-primary btn-sm">
                      {syncingGH ? 'Syncing...' : 'Sync GitHub'}
                    </button>
                  </form>

                  {repo.githubUrl && (
                    <a href={repo.githubUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--primary)', textDecoration: 'none' }}>
                      Open {repo.githubUrl} <ExternalLink size={12} />
                    </a>
                  )}

                  {githubMeta && (
                    <div style={{ padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 600 }}>
                        <span>{githubMeta.fullName}</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          ★ {githubMeta.stars} · Forks {githubMeta.forks} · {githubMeta.language}
                        </span>
                      </div>
                      {(githubMeta.recentCommits || []).length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {githubMeta.recentCommits.map(gc => (
                            <div key={gc.sha} style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{gc.sha}</span>
                              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{gc.message}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Create Task Modal */}
        <Modal isOpen={showAddTask} onClose={() => setShowAddTask(false)} title="Create Task">
          <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="form-label">Title *</label>
              <input className="input" placeholder="e.g. Build WebSocket sync" value={newTitle} onChange={e => setNewTitle(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Description</label>
              <textarea className="input" rows={3} placeholder="Acceptance criteria..." value={newDesc} onChange={e => setNewDesc(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Status</label>
                <select className="input" value={newTaskCol} onChange={e => setNewTaskCol(e.target.value)}>
                  {Object.entries(COLUMN_COLORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Priority</label>
                <select className="input" value={newPriority} onChange={e => setNewPriority(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Assignee</label>
                <select className="input" value={newAssigneeId} onChange={e => setNewAssigneeId(e.target.value)}>
                  {(project?.squadMembers || []).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Due Date</label>
                <input type="date" className="input" value={newDueDate} onChange={e => setNewDueDate(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="form-label">Labels (comma-separated)</label>
              <input className="input" placeholder="feature, backend, ui" value={newLabels} onChange={e => setNewLabels(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowAddTask(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Add Task</button>
            </div>
          </form>
        </Modal>

        {/* Task Detail Modal */}
        <Modal isOpen={Boolean(selectedTask)} onClose={() => setSelectedTask(null)} title={selectedTask?.title || 'Task'} maxWidth="620px">
          {selectedTask && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {Object.entries(COLUMN_COLORS).map(([colKey, info]) => (
                    <button
                      key={colKey}
                      onClick={() => handleMoveFromModal(selectedTask, colKey)}
                      style={{
                        padding: '5px 10px', borderRadius: 'var(--radius-sm)', fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer',
                        background: selectedTask.columnKey === colKey ? 'var(--text-primary)' : 'var(--bg-tertiary)',
                        color: selectedTask.columnKey === colKey ? 'var(--bg-primary)' : 'var(--text-secondary)',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      {info.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => setEditingTask(e => !e)} className="btn btn-outline btn-sm">
                    <Edit3 size={13} /> {editingTask ? 'Cancel Edit' : 'Edit'}
                  </button>
                  {!selectedTask.branchName && (
                    <button onClick={() => openBranchModalForTask(selectedTask)} className="btn btn-outline btn-sm">
                      <GitBranch size={13} /> Create Branch
                    </button>
                  )}
                  <button onClick={() => handleDeleteTask(selectedTask.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>

              {editingTask && (
                <form onSubmit={handleSaveTaskEdits} style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input className="input" value={editTaskForm.title} onChange={e => setEditTaskForm(f => ({ ...f, title: e.target.value }))} placeholder="Task title" required />
                  <textarea className="input" rows={2} value={editTaskForm.description} onChange={e => setEditTaskForm(f => ({ ...f, description: e.target.value }))} placeholder="Description" />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <select className="input" value={editTaskForm.priority} onChange={e => setEditTaskForm(f => ({ ...f, priority: e.target.value }))}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                    <select className="input" value={editTaskForm.assigneeId} onChange={e => setEditTaskForm(f => ({ ...f, assigneeId: e.target.value }))}>
                      {(project?.squadMembers || []).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                    <input type="date" className="input" value={editTaskForm.dueDate} onChange={e => setEditTaskForm(f => ({ ...f, dueDate: e.target.value }))} />
                  </div>
                  <input className="input" value={editTaskForm.labels} onChange={e => setEditTaskForm(f => ({ ...f, labels: e.target.value }))} placeholder="Labels (comma-separated)" />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm">Save Task</button>
                  </div>
                </form>
              )}

              {selectedTask.description && (
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.88rem' }}>{selectedTask.description}</p>
              )}

              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <span>Assignee: <strong style={{ color: 'var(--text-primary)' }}>{selectedTask.assignee?.name}</strong></span>
                <span>Priority: <strong style={{ color: 'var(--text-primary)', textTransform: 'capitalize' }}>{selectedTask.priority}</strong></span>
                {selectedTask.branchName && (
                  <span>Branch: <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{selectedTask.branchName}</code></span>
                )}
                {selectedTask.dueDate && <span>Due: <strong style={{ color: 'var(--text-primary)' }}>{selectedTask.dueDate}</strong></span>}
              </div>

              <div>
                <h4 style={{ fontWeight: 600, fontSize: '0.86rem', marginBottom: 8 }}>Checklist</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                  {(selectedTask.checklist || []).map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleToggleChecklist(selectedTask, idx)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 6, cursor: 'pointer' }}
                    >
                      <div style={{
                        width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${item.done ? 'var(--secondary)' : 'var(--border-color)'}`,
                        background: item.done ? 'var(--secondary)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {item.done && <Check size={11} color="#fff" strokeWidth={3} />}
                      </div>
                      <span style={{ fontSize: '0.85rem', textDecoration: item.done ? 'line-through' : 'none', color: item.done ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                        {item.text}
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" placeholder="Add subtask..." value={newChecklistItem} onChange={e => setNewChecklistItem(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddChecklistItem(selectedTask))} style={{ height: 34, fontSize: '0.84rem' }} />
                  <button type="button" onClick={() => handleAddChecklistItem(selectedTask)} className="btn btn-outline btn-sm">Add</button>
                </div>
              </div>

              <div>
                <h4 style={{ fontWeight: 600, fontSize: '0.86rem', marginBottom: 8 }}>Comments ({selectedTask.commentList?.length || 0})</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 150, overflowY: 'auto', marginBottom: 10 }}>
                  {(selectedTask.commentList || []).map(c => (
                    <div key={c.id} style={{ padding: '8px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 6 }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{c.authorName}</div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{c.body}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" placeholder="Write a comment..." value={commentText} onChange={e => setCommentText(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddComment(selectedTask))} style={{ height: 36, fontSize: '0.84rem' }} />
                  <button type="button" onClick={() => handleAddComment(selectedTask)} className="btn btn-primary btn-sm"><Send size={13} /></button>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* New Branch Modal */}
        <Modal isOpen={showNewBranchModal} onClose={() => setShowNewBranchModal(false)} title="Create Git Branch">
          <form onSubmit={handleCreateBranch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="form-label">Branch Name *</label>
              <input className="input" style={{ fontFamily: 'var(--font-mono)' }} placeholder="feat/realtime-sync" value={newBranchName} onChange={e => setNewBranchName(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Branch From</label>
              <select className="input" value={newBranchBase} onChange={e => setNewBranchBase(e.target.value)}>
                {(repo?.branches || []).map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowNewBranchModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Create Branch</button>
            </div>
          </form>
        </Modal>

        {/* New File Modal */}
        <Modal isOpen={showNewFileModal} onClose={() => setShowNewFileModal(false)} title="Add File to Repository">
          <form onSubmit={handleAddNewFile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="form-label">File Path *</label>
              <input className="input" style={{ fontFamily: 'var(--font-mono)' }} placeholder="src/api/client.js" value={newFilePath} onChange={e => setNewFilePath(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Initial Content</label>
              <textarea className="input" rows={4} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }} placeholder="// Code..." value={newFileInitial} onChange={e => setNewFileInitial(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowNewFileModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Create in Editor</button>
            </div>
          </form>
        </Modal>

        {/* Create Pull Request Modal */}
        <Modal isOpen={showCreatePR} onClose={() => setShowCreatePR(false)} title="Open Pull Request" maxWidth="600px">
          <form onSubmit={handleSubmitPR} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Source Branch</label>
                <select className="input" value={prSource} onChange={e => {
                  setPrSource(e.target.value);
                  projectService.getDiff(id, e.target.value, prTarget).then(setPrDiff).catch(() => {});
                }}>
                  {(repo?.branches || []).map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Target Branch</label>
                <select className="input" value={prTarget} onChange={e => {
                  setPrTarget(e.target.value);
                  projectService.getDiff(id, prSource, e.target.value).then(setPrDiff).catch(() => {});
                }}>
                  {(repo?.branches || []).map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="form-label">Pull Request Title *</label>
              <input className="input" placeholder="feat: implement collaborative sync" value={prTitle} onChange={e => setPrTitle(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Summary</label>
              <textarea className="input" rows={3} placeholder="Describe what changed and how it was tested..." value={prDesc} onChange={e => setPrDesc(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Close Linked Tasks on Merge (Optional)</label>
              <div style={{ maxHeight: 120, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: 8 }}>
                {Object.values(project?.columns || {}).flat().filter(t => t.columnKey !== 'done').map(t => (
                  <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={prLinkedTasks.includes(t.id)}
                      onChange={e => setPrLinkedTasks(prev => e.target.checked ? [...prev, t.id] : prev.filter(x => x !== t.id))}
                    />
                    <span>{t.title}</span>
                  </label>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowCreatePR(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Create Pull Request</button>
            </div>
          </form>
        </Modal>

        {/* Delete File Confirmation Modal */}
        <Modal isOpen={Boolean(confirmDeleteFilePath)} onClose={() => setConfirmDeleteFilePath('')} title="Delete Repository File">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Delete <code style={{ fontFamily: 'var(--font-mono)' }}>{confirmDeleteFilePath}</code> from branch <code style={{ fontFamily: 'var(--font-mono)' }}>{activeBranch}</code>? This creates a new commit removing the file.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDeleteFilePath('')}>Cancel</button>
              <button type="button" className="btn btn-primary" style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => handleDeleteRepoFile(confirmDeleteFilePath)}>
                Delete File
              </button>
            </div>
          </div>
        </Modal>

        {/* Project Settings & Delete Modal */}
        <Modal isOpen={showProjectSettings} onClose={() => setShowProjectSettings(false)} title="Project Settings">
          <form onSubmit={handleSaveProjectSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Project Name</label>
              <input className="input" value={projectForm.name} onChange={e => setProjectForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div>
              <label className="form-label">Description</label>
              <textarea className="input" rows={3} value={projectForm.description} onChange={e => setProjectForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Status</label>
                <select className="input" value={projectForm.status} onChange={e => setProjectForm(f => ({ ...f, status: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="form-label">Target Deadline</label>
                <input type="date" className="input" value={projectForm.deadline} onChange={e => setProjectForm(f => ({ ...f, deadline: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
              {!confirmDeleteProject ? (
                <button type="button" onClick={() => setConfirmDeleteProject(true)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                  <Trash2 size={14} /> Delete Project
                </button>
              ) : (
                <button type="button" onClick={handleDeleteProject} className="btn btn-primary btn-sm" style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}>
                  Confirm Permanent Delete
                </button>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowProjectSettings(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Settings</button>
              </div>
            </div>
          </form>
        </Modal>
      </main>

      <style>{`
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
          .show-mobile { display: flex !important; }
        }
        @media (min-width: 769px) {
          .show-mobile { display: none !important; }
          .hide-mobile { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
