package queue

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// TaskStatus represents the current state of a task in the queue.
type TaskStatus string

const (
	StatusQueued    TaskStatus = "Queued"
	StatusRunning   TaskStatus = "Running"
	StatusCompleted TaskStatus = "Completed"
	StatusFailed    TaskStatus = "Failed"
)

// TaskType describes the type of operation.
type TaskType string

const (
	TypeDownload TaskType = "Download"
	TypeAutoLink TaskType = "AutoLink"
)

// Task holds information about a queued background job.
type Task struct {
	ID       string     `json:"id"`
	Type     TaskType   `json:"type"`
	Name     string     `json:"name"`
	Status   TaskStatus `json:"status"`
	Progress string     `json:"progress"`
	Error    string     `json:"error,omitempty"`
	Logs     []string   `json:"logs"`

	// execution is the actual function to run. It's hidden from JSON.
	execution func(func(progress string)) error `json:"-"`
}

// Manager handles a sequential queue of background tasks and broadcasts updates to the Wails frontend.
type Manager struct {
	ctx      context.Context
	tasks    []*Task
	taskChan chan *Task
	mu       sync.RWMutex
}

// NewManager creates and starts a new Task Queue Manager.
func NewManager() *Manager {
	m := &Manager{
		tasks:    make([]*Task, 0),
		taskChan: make(chan *Task, 100),
	}
	return m
}

// Start begins the background worker to process tasks sequentially.
func (m *Manager) Start(ctx context.Context) {
	m.ctx = ctx
	go m.worker()
}

func (m *Manager) appendLog(task *Task, msg string) {
	timestamp := time.Now().Format("15:04:05")
	task.Logs = append(task.Logs, fmt.Sprintf("[%s] %s", timestamp, msg))
}

// Add pushes a new task into the queue.
func (m *Manager) Add(taskType TaskType, name string, execution func(updateProgress func(string)) error) {
	m.mu.Lock()
	task := &Task{
		ID:        fmt.Sprintf("%s-%d", taskType, len(m.tasks)+1),
		Type:      taskType,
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

// GetTasks returns a copy of the current task list for Wails binding (optional).
func (m *Manager) GetTasks() []Task {
	m.mu.RLock()
	defer m.mu.RUnlock()
	
	// Create a copy so we don't leak pointers
	copyTasks := make([]Task, len(m.tasks))
	for i, t := range m.tasks {
		copyTasks[i] = *t
	}
	return copyTasks
}

// worker processes tasks one by one.
func (m *Manager) worker() {
	for {
		select {
		case <-m.ctx.Done():
			return
		case task := <-m.taskChan:
			m.mu.Lock()
			task.Status = StatusRunning
			task.Progress = "Starting..."
			m.appendLog(task, "Task started execution")
			m.mu.Unlock()
			m.emit()

			// Run the task
			err := task.execution(func(progress string) {
				m.mu.Lock()
				task.Progress = progress
				m.appendLog(task, progress)
				m.mu.Unlock()
				m.emit()
			})

			m.mu.Lock()
			if err != nil {
				task.Status = StatusFailed
				task.Error = err.Error()
				task.Progress = "Failed"
				m.appendLog(task, "Task failed: "+err.Error())
			} else {
				task.Status = StatusCompleted
				task.Progress = "Done"
				m.appendLog(task, "Task completed successfully")
			}
			m.mu.Unlock()
			
			// Always emit on completion/failure
			m.emit()
			// We can also emit a special global event for UI refreshes
			if m.ctx != nil {
				runtime.EventsEmit(m.ctx, "queue-task-finished")
			}
		}
	}
}

// emit broadcasts the current task state to the Wails frontend.
func (m *Manager) emit() {
	m.mu.RLock()
	defer m.mu.RUnlock()

	if m.ctx != nil {
		// Filter out completed/failed tasks that are older or just send all
		// For simplicity, we send all tasks. The frontend can filter or show history.
		runtime.EventsEmit(m.ctx, "queue-update", m.tasks)
	}
}
