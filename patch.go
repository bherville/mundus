package main
import "os"
import "path/filepath"
func init() {
    logPath = filepath.Join(os.Getenv("APPDATA"), "Mundus", "mundus-crash.log")
    os.MkdirAll(filepath.Dir(logPath), 0755)
}
