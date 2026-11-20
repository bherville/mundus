package logger

import (
	"fmt"
	"io"
	"os"
	"path/filepath"

	"github.com/sirupsen/logrus"
)

// WailsLogger adapter for Wails to use our centralized logrus
type WailsLogger struct {
	logger *logrus.Logger
}

func (l *WailsLogger) Print(message string)   { l.logger.Info(message) }
func (l *WailsLogger) Trace(message string)   { l.logger.Trace(message) }
func (l *WailsLogger) Debug(message string)   { l.logger.Debug(message) }
func (l *WailsLogger) Info(message string)    { l.logger.Info(message) }
func (l *WailsLogger) Warning(message string) { l.logger.Warn(message) }
func (l *WailsLogger) Error(message string)   { l.logger.Error(message) }
func (l *WailsLogger) Fatal(message string)   { l.logger.Fatal(message) }

// Wails returns an instance of WailsLogger adapter wrapping the global standard logger.
func Wails() *WailsLogger {
	return &WailsLogger{logger: logrus.StandardLogger()}
}

type ignoreErrorWriter struct {
	w io.Writer
}

func (i *ignoreErrorWriter) Write(p []byte) (int, error) {
	i.w.Write(p)
	// Always return success to prevent MultiWriter from aborting
	return len(p), nil
}

// InitLogger configures the global logrus logger
func InitLogger(enabled bool, logPath, logFormat, logLevel string) error {
	return InitLoggerWithWriter(enabled, os.Stdout, logPath, logFormat, logLevel)
}

// InitLoggerWithWriter configures the global logrus logger with a specific console writer (e.g. os.Stderr for stdio RPC).
func InitLoggerWithWriter(enabled bool, consoleOut io.Writer, logPath, logFormat, logLevel string) error {
	if !enabled {
		logrus.SetOutput(io.Discard)
		return nil
	}

	// Parse level
	level, err := logrus.ParseLevel(logLevel)
	if err != nil {
		level = logrus.InfoLevel
	}
	logrus.SetLevel(level)

	// Setup format
	if logFormat == "json" {
		logrus.SetFormatter(&logrus.JSONFormatter{})
	} else {
		logrus.SetFormatter(&logrus.TextFormatter{
			FullTimestamp: true,
		})
	}

	var outputs []io.Writer

	if consoleOut != nil {
		// Custom writer to ignore stdout/stderr errors (crucial for Windows GUI apps)
		outputs = append(outputs, &ignoreErrorWriter{w: consoleOut})
	}

	// Add file output if logPath is provided
	if logPath != "" {
		if err := os.MkdirAll(filepath.Dir(logPath), 0755); err != nil {
			return fmt.Errorf("failed to create log directory: %w", err)
		}
		file, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
		if err != nil {
			return fmt.Errorf("failed to open log file: %w", err)
		}
		outputs = append(outputs, file)
	}

	if len(outputs) == 0 {
		logrus.SetOutput(io.Discard)
	} else {
		logrus.SetOutput(io.MultiWriter(outputs...))
	}

	return nil
}

// RedirectConsoleOutput replaces the logger's output writer (useful to protect stdio JSON-RPC streams).
func RedirectConsoleOutput(w io.Writer) {
	if w == nil {
		logrus.SetOutput(io.Discard)
		return
	}
	logrus.SetOutput(&ignoreErrorWriter{w: w})
}

// Log functions that expose the standard logrus methods for convenience
var (
	Trace = logrus.Trace
	Debug = logrus.Debug
	Info  = logrus.Info
	Warn  = logrus.Warn
	Error = logrus.Error
	Fatal = logrus.Fatal
	Panic = logrus.Panic

	Tracef = logrus.Tracef
	Debugf = logrus.Debugf
	Infof  = logrus.Infof
	Warnf  = logrus.Warnf
	Errorf = logrus.Errorf
	Fatalf = logrus.Fatalf
	Panicf = logrus.Panicf
)
