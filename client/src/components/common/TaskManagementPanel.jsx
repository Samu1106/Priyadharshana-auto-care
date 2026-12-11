import { useState } from 'react'
import { useAddTasks, useUpdateTaskStatus } from '../../services/jobCardService'
import { toast } from 'sonner'

const TaskManagementPanel = ({ jobCardId, tasks = [], overallProgress = 0, isHold = false, isMechanic = false, isComplete = false }) => {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const { mutate: addTask, isPending: addingTask } = useAddTasks(jobCardId)
  const { mutate: updateStatus, isPending: updatingStatus } = useUpdateTaskStatus(jobCardId)

  const [newTaskName, setNewTaskName] = useState('')
  const [isCritical, setIsCritical] = useState(false)
  const [estimatedTime, setEstimatedTime] = useState('')
  const [holdReason, setHoldReason] = useState('')
  const [taskOnHoldId, setTaskOnHoldId] = useState(null) // Which task is currently being put on hold

  const handleAddTask = () => {
    if (!newTaskName.trim()) return toast.error('Task name is required')
    addTask([{ 
      name: newTaskName, 
      isCritical, 
      estimatedTimeHours: Number(estimatedTime) || 0 
    }], {
      onSuccess: () => {
        setNewTaskName('')
        setIsCritical(false)
        setEstimatedTime('')
      }
    })
  }

  const handleStatusChange = (taskId, status) => {
    if (status === 'on_hold') {
      setTaskOnHoldId(taskId)
      return
    }
    updateStatus({ taskId, status })
  }

  const submitHoldReason = () => {
    if (!holdReason.trim()) return toast.error('Please specify a hold reason')
    updateStatus({ taskId: taskOnHoldId, status: 'on_hold', holdReason }, {
      onSuccess: () => {
        setTaskOnHoldId(null)
        setHoldReason('')
      }
    })
  }

  // Count metrics
  const critTotal = safeTasks.filter(t => t?.isCritical).length
  const critDone = safeTasks.filter(t => t?.isCritical && t?.status === 'completed').length
  const nonTotal = safeTasks.filter(t => !t?.isCritical).length
  const nonDone = safeTasks.filter(t => !t?.isCritical && t?.status === 'completed').length
  
  // Calculate Time
  const remainingHours = safeTasks
    .filter(t => t?.status !== 'completed')
    .reduce((sum, t) => sum + (t?.estimatedTimeHours || 0), 0)

  return (
    <div className="task-panel-card">
      <div className="task-header">
        <h2 style={{ lineHeight: '1.2' }}>🛠️ Repair Tasks</h2>
        {isHold && <span className="hold-badge">⚠️ On Hold</span>}
      </div>

      <div className="task-progress-section">
        <div className="progress-row">
          <div className="progress-bar-bg">
            <div 
              className={`progress-fill ${isHold ? 'hold' : ''}`} 
              style={{ width: `${overallProgress}%` }} 
            />
          </div>
          <span className="progress-text">{overallProgress}%</span>
        </div>
        <div className="task-stats">
          {isMechanic ? (
            <>
              <span className="stat-crit">Critical (70%): {critDone}/{critTotal}</span>
              <span className="stat-non">Normal (30%): {nonDone}/{nonTotal}</span>
            </>
          ) : (
            <>
              <span className="stat-crit">Major Repairs: {critDone}/{critTotal}</span>
              <span className="stat-non">Standard Services: {nonDone}/{nonTotal}</span>
            </>
          )}
        </div>
        {remainingHours > 0 && (
          <div className="task-time-estimate" style={{ marginTop: '0.75rem', fontWeight: '600', fontSize: '0.85rem', color: '#4b5563', display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'center' }}>
            <span style={{ fontSize: '1rem' }}>⏱️</span> 
            <span>Estimated Time Remaining: <strong style={{ color: '#111827' }}>{remainingHours} Hours</strong></span>
          </div>
        )}
      </div>

      {isMechanic && !isComplete && (
        <div className="add-task-form">
          <input 
            type="text" 
            placeholder="E.g. Replace engine oil..." 
            value={newTaskName}
            onChange={(e) => setNewTaskName(e.target.value)}
            disabled={addingTask}
            style={{ flex: 1, minWidth: '150px' }}
          />
          <input 
            type="number" 
            placeholder="Hrs" 
            value={estimatedTime}
            onChange={(e) => setEstimatedTime(e.target.value)}
            disabled={addingTask}
            min="0"
            step="0.5"
            style={{ width: '70px', textAlign: 'center' }}
          />
          <label className="checkbox-label" style={{ whiteSpace: 'nowrap' }}>
            <input 
              type="checkbox" 
              checked={isCritical} 
              onChange={(e) => setIsCritical(e.target.checked)} 
              disabled={addingTask}
            />
            Critical?
          </label>
          <button className="add-btn" onClick={handleAddTask} disabled={addingTask}>
            {addingTask ? 'Adding...' : '+ Add'}
          </button>
        </div>
      )}

      <div className="task-list">
        {safeTasks.length === 0 ? (
          <p className="jcd-empty-text">No tasks added yet.</p>
        ) : (
          safeTasks.map(task => (
            <div key={task?._id || Math.random()} className={`task-item ${task?.status || 'pending'}`}>
              <div className="task-info">
                <span className="task-name">
                  {task?.isCritical && <span className="crit-icon">{isMechanic ? '🔥' : '⭐'}</span>}
                  {task?.name || 'Unnamed Task'}
                  {task?.estimatedTimeHours > 0 && <span className="task-time-badge" style={{ fontSize: '0.8em', marginLeft: '8px', color: '#6b7280' }}>({task.estimatedTimeHours}h)</span>}
                </span>
                <span className={`task-status-badge ${task?.status || 'pending'}`}>
                  {(task?.status || 'pending').replace('_', ' ')}
                </span>
              </div>

              {task?.status === 'on_hold' && task?.holdReason && (
                <div className="hold-reason-text">Reason: {task.holdReason}</div>
              )}

              {isMechanic && !isComplete && (
                <div className="task-actions">
                  {taskOnHoldId === task?._id ? (
                    <div className="hold-reason-form">
                      <input 
                        type="text" 
                        placeholder="Why is it on hold?" 
                        value={holdReason} 
                        onChange={e => setHoldReason(e.target.value)} 
                        autoFocus
                      />
                      <div className="hold-reason-actions">
                        <button onClick={submitHoldReason}>Save</button>
                        <button className="cancel-btn" onClick={() => setTaskOnHoldId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <select 
                      value={task?.status || 'pending'} 
                      onChange={(e) => handleStatusChange(task._id, e.target.value)}
                      disabled={updatingStatus}
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed ✅</option>
                      <option value="on_hold">On Hold ⚠️</option>
                    </select>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <style>{`
        .task-panel-card { 
          background: #ffffff; 
          border-radius: 1rem; 
          padding: 1.5rem; 
          border: 1px solid #e2e8f0; 
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03); 
          display: flex; flex-direction: column; gap: 1.25rem; 
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
        }
        .task-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.75rem; gap: 0.5rem; }
        .task-header h2 { font-size: 1.15rem; font-weight: 800; color: #0f172a; margin: 0; letter-spacing: -0.015em; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
        .hold-badge { background: #fee2e2; color: #b91c1c; padding: 0.25rem 0.625rem; border-radius: 999px; font-size: 0.75rem; font-weight: 800; border: 1px solid #fca5a5; letter-spacing: 0.02em; white-space: nowrap; flex-shrink: 0; }
        
        .task-progress-section { background: #f8fafc; padding: 1.25rem; border-radius: 0.75rem; border: 1px solid #e2e8f0; }
        .progress-row { display: flex; align-items: center; gap: 1rem; margin-bottom: 0.75rem; }
        .progress-bar-bg { flex: 1; height: 12px; background: #e2e8f0; border-radius: 6px; overflow: hidden; }
        .progress-fill { height: 100%; background: var(--color-primary); transition: width 0.5s ease-in-out; border-radius: 6px; }
        .progress-fill.hold { background: #f59e0b; }
        .progress-text { font-weight: 800; color: var(--color-primary); font-size: 1.05rem; width: 45px; text-align: right; }
        .task-stats { display: flex; justify-content: space-between; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
        .stat-crit { color: #e11d48; }
        .stat-non { color: #2563eb; }

        .add-task-form { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; background: #f8fafc; padding: 1rem; border-radius: 0.75rem; border: 1px dashed #cbd5e1; }
        .add-task-form input[type="text"] { flex: 1; padding: 0.625rem 0.875rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; min-width: 200px; font-size: 0.8125rem; font-weight: 600; font-family: inherit; color: #1e293b; }
        .add-task-form input[type="text"]::placeholder { color: #94a3b8; font-weight: 500; }
        .checkbox-label { font-size: 0.8125rem; display: flex; align-items: center; gap: 0.375rem; font-weight: 700; color: #e11d48; cursor: pointer; }
        .add-btn { background: #0f172a; color: white; border: none; padding: 0.625rem 1.25rem; border-radius: 0.5rem; cursor: pointer; font-weight: 700; font-size: 0.8125rem; transition: background 0.2s; font-family: inherit; }
        .add-btn:hover:not(:disabled) { background: #1e293b; transform: translateY(-1px); }
        .add-btn:disabled { opacity: 0.5; }

        .task-list { display: flex; flex-direction: column; gap: 0.625rem; }
        .jcd-empty-text { font-size: 0.8125rem; color: #64748b; font-weight: 600; font-style: italic; text-align: center; padding: 1rem 0; }
        .task-item { padding: 0.875rem 1rem; border: 1px solid #e2e8f0; border-radius: 0.75rem; background: white; transition: all 0.2s; box-shadow: 0 1px 2px rgba(0,0,0,0.02); }
        .task-item.completed { background: #f0fdf4; border-color: #bbf7d0; }
        .task-item.in_progress { border-color: #bfdbfe; background: #eff6ff; border-left: 4px solid #3b82f6; }
        .task-item.on_hold { border-color: #fde68a; background: #fffbeb; border-left: 4px solid #f59e0b; }
        
        .task-info { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
        .task-name { font-weight: 700; font-size: 0.875rem; display: flex; align-items: center; gap: 0.375rem; color: #1e293b; letter-spacing: -0.01em; }
        .crit-icon { font-size: 1rem; }
        
        .task-status-badge { font-size: 0.65rem; text-transform: uppercase; padding: 0.25rem 0.625rem; border-radius: 999px; font-weight: 800; letter-spacing: 0.05em; }
        .task-status-badge.pending { background: #e2e8f0; color: #475569; }
        .task-status-badge.in_progress { background: #dbeafe; color: #1d4ed8; }
        .task-status-badge.completed { background: #dcfce3; color: #15803d; }
        .task-status-badge.on_hold { background: #fef3c7; color: #b45309; }

        .hold-reason-text { font-size: 0.75rem; color: #b45309; margin-bottom: 0.75rem; background: #fef3c7; padding: 0.5rem 0.75rem; border-radius: 0.5rem; font-weight: 600; border: 1px solid #fde68a; }

        .task-actions { border-top: 1px dashed #cbd5e1; padding-top: 0.75rem; margin-top: 0.25rem; }
        .task-actions select { width: 100%; padding: 0.5rem; border: 1px solid #cbd5e1; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 600; background: #f8fafc; color: #334155; font-family: inherit; cursor: pointer; }
        .task-actions select:focus { outline: none; border-color: var(--color-primary); }
        
        .hold-reason-form { display: flex; flex-direction: column; gap: 0.5rem; }
        .hold-reason-form input { width: 100%; padding: 0.5rem 0.75rem; font-size: 0.8125rem; font-weight: 500; border: 1px solid #fcd34d; border-radius: 0.5rem; font-family: inherit; }
        .hold-reason-actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
        .hold-reason-form button { padding: 0.5rem 1rem; flex: 0 0 auto; background: #0f172a; color: white; border: none; border-radius: 0.5rem; font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: 0.2s; }
        .hold-reason-form button:hover { background: #1e293b; }
        .hold-reason-form button.cancel-btn { background: #f1f5f9; color: #475569; }
        .hold-reason-form button.cancel-btn:hover { background: #e2e8f0; }
      `}</style>
    </div>
  )
}

export default TaskManagementPanel
