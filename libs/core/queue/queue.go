package queue

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"gitlab.com/bherville/mundus/libs/core/logger"
)

// TaskStatus represents the current state of a task in the queue.
type TaskStatus string

const (
	StatusQueued    TaskStatus = "Queued"
	StatusRunning   TaskStatus = "Running"
	StatusCompleted TaskStatus = "Completed"
	StatusFailed    TaskStatus = "Failed"
	StatusCancelled TaskStatus = "Cancelled"
)

// TaskType describes the type of operation.
type TaskType string

const (
	TypeDownload            TaskType = "Download"
	TypeAutoLink            TaskType = "AutoLink"
	TypeUpdateCheck         TaskType = "UpdateCheck"
	TypeMinionImport        TaskType = "MinionImport"
	TypeAnalyzeUnmanaged    TaskType = "AnalyzeUnmanaged"
	TypeResolveDependencies TaskType = "ResolveDependencies"
	TypeUpdateMetadata      TaskType = "UpdateMetadata"
	TypeRemove              TaskType = "Remove"
	TypeReinstall           TaskType = "Reinstall"
	TypeImportAddons        TaskType = "ImportAddons"
	TypeCreateBackup        TaskType = "CreateBackup"
	TypeRestoreBackup       TaskType = "RestoreBackup"
	TypeDeleteBackup        TaskType = "DeleteBackup"
	TypeSaveProfile         TaskType = "SaveProfile"
	TypeApplyProfile        TaskType = "ApplyProfile"
	TypeDeleteProfile       TaskType = "DeleteProfile"
)

// Task holds information about a queued background job.
type Task struct {
	ID       string     `json:"id"`
	Type     TaskType   `json:"type"`
	TargetID string     `json:"target_id,omitempty"`
	Name     string     `json:"name"`
	Status   TaskStatus `json:"status"`
	Progress string     `json:"progress"`
	Error    string     `json:"error,omitempty"`
	Logs     []string   `json:"logs"`

	// execution is the actual function to run. It's hidden from JSON.
	execution func(ctx context.Context, updateName func(string), progress func(string)) error `json:"-"`
	
	// cancel is the function to trigger context cancellation.
	cancel context.CancelFunc `json:"-"`
}

// Manager handles a sequential queue of background tasks and broadcasts updates to the Wails frontend.
type Manager struct {
	ctx      context.Context
	tasks    []*Task
	taskChan chan *Task
	mu       sync.RWMutex

	maxDownloads   int
	downloadSem    chan struct{}
	updateCheckSem chan struct{} // limits concurrent update-check tasks to 1

	lastEmit      time.Time
	emitScheduled bool
	emitMu        sync.Mutex

	eventsEmit func(ctx context.Context, eventName string, optionalData ...interface{})
	OnTaskFinished func(task *Task)
}

// NewManager creates and starts a new Task Queue Manager.
func NewManager() *Manager {
	logger.Info("Initializing Queue Manager")
	m := &Manager{
		tasks:          make([]*Task, 0),
		taskChan:       make(chan *Task, 100),
		maxDownloads:   3, // Default, will be updated via SetDownloadConcurrency
		downloadSem:    make(chan struct{}, 3),
		updateCheckSem: make(chan struct{}, 1), // only 1 update check at a time
		eventsEmit:     runtime.EventsEmit,
	}
	return m
}

// SetDownloadConcurrency updates the maximum number of concurrent downloads allowed.
func (m *Manager) SetDownloadConcurrency(max int) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if max <= 0 {
		max = 1
	}
	if max != m.maxDownloads {
		logger.Infof("Updated queue download concurrency to %d", max)
		m.maxDownloads = max
		// Recreate the semaphore to respect the new limit
		// Note: we don't drain the old one, we just replace it.
		// Active downloads will still finish since they wait on the WaitGroup or just finish independently.
		m.downloadSem = make(chan struct{}, max)
	}
}

// Start begins the background worker to process tasks sequentially.
func (m *Manager) Start(ctx context.Context) {
	logger.Info("Starting Queue background worker")
	m.ctx = ctx
	go m.worker()
}

func (m *Manager) appendLog(task *Task, msg string) {
	timestamp := time.Now().Format("15:04:05")
	task.Logs = append(task.Logs, fmt.Sprintf("[%s] %s", timestamp, msg))
}

// AddWithTarget pushes a new task into the queue with a specific target ID.
func (m *Manager) AddWithTarget(taskType TaskType, targetID string, name string, execution func(ctx context.Context, updateName func(string), updateProgress func(string)) error) {
	m.mu.Lock()
	task := &Task{
		ID:        fmt.Sprintf("%s-%d", taskType, len(m.tasks)+1),
		Type:      taskType,
		TargetID:  targetID,
		Name:      name,
		Status:    StatusQueued,
		Progress:  "Waiting in queue...",
		Logs:      []string{},
		execution: execution,
	}
	m.appendLog(task, "Task queued")
	m.tasks = append(m.tasks, task)
	m.mu.Unlock()

	m.emit()

	// Push to worker channel
	m.taskChan <- task
}

// Add pushes a new task into the queue.
func (m *Manager) Add(taskType TaskType, name string, execution func(ctx context.Context, updateName func(string), updateProgress func(string)) error) {
	m.AddWithTarget(taskType, "", name, execution)
}

func cloneTaskLocked(t *Task) Task {
	cp := *t
	if t.Logs != nil {
		cp.Logs = make([]string, len(t.Logs))
		copy(cp.Logs, t.Logs)
	}
	return cp
}

// GetTasks returns a copy of the current task list for Wails binding (optional).
func (m *Manager) GetTasks() []Task {
	m.mu.RLock()
	defer m.mu.RUnlock()
	
	// Create a copy so we don't leak pointers
	copyTasks := make([]Task, len(m.tasks))
	for i, t := range m.tasks {
		copyTasks[i] = cloneTaskLocked(t)
	}
	return copyTasks
}

// worker processes tasks from the channel.
func (m *Manager) worker() {
	var wg sync.WaitGroup

	for {
		select {
		case <-m.ctx.Done():
			wg.Wait()
			return
		case task := <-m.taskChan:
			m.mu.Lock()
			if task.Status == StatusCancelled {
				m.mu.Unlock()
				continue
			}

			taskCtx, cancel := context.WithCancel(m.ctx)
			task.cancel = cancel

			// Capture the current semaphores while holding the lock.
			sem := m.downloadSem
			ucSem := m.updateCheckSem
			m.mu.Unlock()

			runTask := func(t *Task, ctx context.Context, cancel context.CancelFunc) {
				defer cancel()

				m.mu.Lock()
				if t.Status == StatusCancelled {
					t.cancel = nil
					t.Progress = "Cancelled"
					m.appendLog(t, "Task was cancelled by user")
					m.mu.Unlock()
					m.emit()
					return
				}
				t.Status = StatusRunning
				t.Progress = "Starting..."
				m.appendLog(t, "Task started execution")
				logger.Debugf("Queue picked up task: [%s] %s", t.ID, t.Name)
				m.mu.Unlock()
				m.emit()

				err := t.execution(ctx, func(name string) {
					m.mu.Lock()
					t.Name = name
					m.appendLog(t, "Task renamed to: "+name)
					m.mu.Unlock()
					m.emit()
				}, func(progress string) {
					m.mu.Lock()
					t.Progress = progress
					m.appendLog(t, progress)
					m.mu.Unlock()
					m.emit()
				})

				m.mu.Lock()
				t.cancel = nil
				
				if t.Status == StatusCancelled {
					t.Progress = "Cancelled"
					m.appendLog(t, "Task was cancelled by user")
					logger.Infof("Task [%s] was cancelled", t.ID)
				} else if err != nil {
					t.Status = StatusFailed
					t.Error = err.Error()
					t.Progress = "Failed"
					m.appendLog(t, "Task failed: "+err.Error())
					logger.Errorf("Task [%s] failed: %v", t.ID, err)
				} else {
					t.Status = StatusCompleted
					t.Progress = "Done"
					m.appendLog(t, "Task completed successfully")
					logger.Infof("Task [%s] completed successfully", t.ID)
				}
				finishedCopy := cloneTaskLocked(t)
				m.mu.Unlock()
				
				m.emit()
				if m.ctx != nil && m.eventsEmit != nil {
					m.eventsEmit(m.ctx, "queue-task-finished", &finishedCopy)
				}
				if m.OnTaskFinished != nil {
					m.OnTaskFinished(&finishedCopy)
				}
			}

			switch task.Type {
			case TypeDownload, TypeReinstall:
				// Download/reinstall tasks run concurrently, bounded by downloadSem.
				// Acquire the semaphore inside the goroutine so the main worker loop
				// never blocks while dispatching other task types.
				wg.Add(1)
				go func(t *Task, ctx context.Context, c context.CancelFunc, s chan struct{}) {
					defer wg.Done()
					select {
					case s <- struct{}{}:
						defer func() { <-s }()
						runTask(t, ctx, c)
					case <-ctx.Done():
						c()
						m.mu.Lock()
						t.cancel = nil
						if t.Status == StatusCancelled {
							t.Progress = "Cancelled"
						}
						m.mu.Unlock()
						m.emit()
					}
				}(task, taskCtx, cancel, sem)
			case TypeUpdateCheck:
				// Update checks run in their own goroutine bounded by updateCheckSem
				// so installs and other user actions are never blocked by a long-running scan,
				// even when multiple update checks (addon + app) are queued together.
				wg.Add(1)
				go func(t *Task, ctx context.Context, c context.CancelFunc, s chan struct{}) {
					defer wg.Done()
					select {
					case s <- struct{}{}:
						defer func() { <-s }()
						runTask(t, ctx, c)
					case <-ctx.Done():
						c()
						m.mu.Lock()
						t.cancel = nil
						if t.Status == StatusCancelled {
							t.Progress = "Cancelled"
						}
						m.mu.Unlock()
						m.emit()
					}
				}(task, taskCtx, cancel, ucSem)
			default:
				// All other tasks run sequentially, blocking the queue worker.
				runTask(task, taskCtx, cancel)
			}
		}
	}
}

// emit broadcasts the current task state to the Wails frontend.
// It is throttled to emit at most once per 100ms to prevent UI freezing.
func (m *Manager) emit() {
	m.emitMu.Lock()
	defer m.emitMu.Unlock()

	now := time.Now()
	if now.Sub(m.lastEmit) >= 100*time.Millisecond {
		m.lastEmit = now
		m.doEmit()
	} else if !m.emitScheduled {
		m.emitScheduled = true
		time.AfterFunc(100*time.Millisecond, func() {
			m.emitMu.Lock()
			m.emitScheduled = false
			m.lastEmit = time.Now()
			m.emitMu.Unlock()
			m.doEmit()
		})
	}
}

func (m *Manager) doEmit() {
	m.mu.RLock()
	ctx := m.ctx
	emitFn := m.eventsEmit
	var tasksSnapshot []Task
	if ctx != nil && emitFn != nil {
		tasksSnapshot = make([]Task, len(m.tasks))
		for i, t := range m.tasks {
			tasksSnapshot[i] = cloneTaskLocked(t)
		}
	}
	m.mu.RUnlock()

	if ctx != nil && emitFn != nil {
		emitFn(ctx, "queue-update", tasksSnapshot)
	}
}

// CancelTask attempts to cancel a queued or running task by ID.
func (m *Manager) CancelTask(id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	for _, task := range m.tasks {
		if task.ID == id {
			if task.Status == StatusCompleted || task.Status == StatusFailed || task.Status == StatusCancelled {
				return fmt.Errorf("task is already finished")
			}
			
			task.Status = StatusCancelled
			task.Progress = "Cancelling..."
			m.appendLog(task, "Cancellation requested")
			
			if task.cancel != nil {
				task.cancel() // Stop the running task context
			}
			
			// We emit immediately because if it's queued and not running, 
			// the worker loop won't emit until it picks it up and skips it.
			go m.emit()
			return nil
		}
	}

	return fmt.Errorf("task not found")
}
