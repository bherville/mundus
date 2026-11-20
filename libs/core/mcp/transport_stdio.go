package mcp

import (
	"bufio"
	"context"
	"errors"
	"io"
	"strings"
	"sync"
)

const maxStdioMessageBytes = 4 * 1024 * 1024 // 4 MiB

// ServeStdio runs a newline-delimited JSON-RPC 2.0 MCP loop reading from `in` and writing
// strictly JSON-RPC frames to `out`. It exits cleanly on io.EOF or ctx cancellation.
func ServeStdio(ctx context.Context, srv *Server, in io.Reader, out io.Writer) error {
	if srv == nil {
		return errors.New("mcp server is nil")
	}

	var writeMu sync.Mutex
	writeFrame := func(payload []byte) error {
		writeMu.Lock()
		defer writeMu.Unlock()
		if _, err := out.Write(payload); err != nil {
			return err
		}
		_, err := out.Write([]byte("\n"))
		return err
	}

	type scanResult struct {
		line string
		err  error
		ok   bool
	}

	lines := make(chan scanResult)
	go func() {
		defer close(lines)
		scanner := bufio.NewScanner(in)
		scanner.Buffer(make([]byte, 64*1024), maxStdioMessageBytes)
		for scanner.Scan() {
			text := scanner.Text()
			select {
			case lines <- scanResult{line: text, ok: true}:
			case <-ctx.Done():
				return
			}
		}
		if err := scanner.Err(); err != nil {
			select {
			case lines <- scanResult{err: err, ok: false}:
			case <-ctx.Done():
			}
		}
	}()

	for {
		select {
		case <-ctx.Done():
			return nil
		case res, open := <-lines:
			if !open {
				return nil
			}
			if !res.ok {
				return res.err
			}
			trimmed := strings.TrimSpace(res.line)
			if trimmed == "" {
				continue
			}

			respBytes, respond, err := srv.HandleMessage(ctx, []byte(trimmed))
			if err != nil {
				return err
			}
			if !respond {
				continue
			}
			if err := writeFrame(respBytes); err != nil {
				return err
			}
		}
	}
}
