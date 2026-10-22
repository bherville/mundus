package queue

import (
	"context"
	"testing"
	"time"
)

func TestManager_AddAndCancel(t *testing.T) {
	m := NewManager()
	m.eventsEmit = nil
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	m.Start(ctx)

	var execCalled bool
	m.Add(TypeDownload, "Test Download", func(ctx context.Context, updateName func(string), updateProgress func(string)) error {
		execCalled = true
		for {
			select {
			case <-ctx.Done():
				return nil
			case <-time.After(10 * time.Millisecond):
				updateProgress("Working...")
			}
		}
	})

	tasks := m.GetTasks()
	if len(tasks) != 1 {
		t.Fatalf("Expected 1 task, got %d", len(tasks))
	}

	taskID := tasks[0].ID
	
	// Wait a tiny bit for worker to pick it up
	time.Sleep(50 * time.Millisecond)

	err := m.CancelTask(taskID)
	if err != nil {
		t.Fatalf("Failed to cancel task: %v", err)
	}

	time.Sleep(50 * time.Millisecond)
	tasks = m.GetTasks()
	
	if tasks[0].Status != StatusCancelled {
		t.Errorf("Expected status Cancelled, got %s", tasks[0].Status)
	}
	
	if !execCalled {
		t.Errorf("Expected execution func to be called")
	}
}

func TestManager_SetDownloadConcurrency(t *testing.T) {
	m := NewManager()
	
	if m.maxDownloads != 3 {
		t.Errorf("Expected default max downloads 3, got %d", m.maxDownloads)
	}
	
	m.SetDownloadConcurrency(5)
	if m.maxDownloads != 5 {
		t.Errorf("Expected max downloads 5, got %d", m.maxDownloads)
	}
	
	m.SetDownloadConcurrency(0)
	if m.maxDownloads != 1 {
		t.Errorf("Expected max downloads 1 when setting <=0, got %d", m.maxDownloads)
	}
}

func TestManager_UpdateChecksDoNotBlockDownloads(t *testing.T) {
	m := NewManager()
	m.eventsEmit = nil
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	m.Start(ctx)

	blockUpdateCheck := make(chan struct{})
	defer close(blockUpdateCheck)

	// Queue two update checks (simulating addon update check + app update check on startup)
	m.Add(TypeUpdateCheck, "Checking for Updates", func(ctx context.Context, updateName func(string), updateProgress func(string)) error {
		<-blockUpdateCheck
		return nil
	})
	m.Add(TypeUpdateCheck, "Checking App Version", func(ctx context.Context, updateName func(string), updateProgress func(string)) error {
		<-blockUpdateCheck
		return nil
	})

	// Queue a download behind the two update checks
	downloadDone := make(chan struct{})
	m.Add(TypeDownload, "Download Addon", func(ctx context.Context, updateName func(string), updateProgress func(string)) error {
		close(downloadDone)
		return nil
	})

	select {
	case <-downloadDone:
		// Success: download was not blocked by the two queued update checks
	case <-time.After(500 * time.Millisecond):
		t.Fatalf("Expected TypeDownload task to execute without being blocked by multiple TypeUpdateCheck tasks")
	}
}
