package backup

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/Azure/azure-sdk-for-go/sdk/azcore/policy"
	"github.com/Azure/azure-sdk-for-go/sdk/storage/azblob"
	"github.com/Azure/azure-sdk-for-go/sdk/storage/azblob/bloberror"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// AzureStorage implements Storage for an Azure Storage Account (Azure Blob Storage).
type AzureStorage struct {
	client     *azblob.Client
	container  string
	prefix     string
	serviceURL string
}

// NewAzureStorage creates a new AzureStorage using the provided config.
func NewAzureStorage(ctx context.Context, cfg store.AzureStorageConfig, prefix string) (*AzureStorage, error) {
	return NewAzureStorageWithStorer(ctx, cfg, prefix, nil)
}

// NewAzureStorageWithStorer creates a new AzureStorage whose HTTP transport is guarded by privacy.ServiceCloudBackups.
func NewAzureStorageWithStorer(ctx context.Context, cfg store.AzureStorageConfig, prefix string, storer store.LocalStorer) (*AzureStorage, error) {
	if storer != nil {
		storeCfg, err := storer.GetConfig()
		if err != nil {
			return nil, err
		}
		if err := privacy.RequireEnabled(storeCfg, privacy.ServiceCloudBackups); err != nil {
			return nil, fmt.Errorf("cloud backups are disabled in privacy settings: %w", err)
		}
	}

	container := strings.TrimSpace(cfg.Container)
	if container == "" {
		container = "mundus-backups"
	}

	authMode := strings.ToLower(strings.TrimSpace(cfg.AuthMode))
	if authMode == "" {
		switch {
		case strings.TrimSpace(cfg.ConnectionString) != "":
			authMode = "connection_string"
		case strings.TrimSpace(cfg.SASToken) != "":
			authMode = "sas_token"
		default:
			authMode = "account_key"
		}
	}

	endpoint := strings.TrimRight(strings.TrimSpace(cfg.Endpoint), "/")
	isInsecureHTTP := strings.HasPrefix(strings.ToLower(endpoint), "http://") ||
		strings.Contains(strings.ToLower(cfg.ConnectionString), "defaultendpointsprotocol=http")

	opts := &azblob.ClientOptions{
		ClientOptions: policy.ClientOptions{
			InsecureAllowCredentialWithHTTP: isInsecureHTTP,
		},
	}
	if storer != nil {
		opts.Transport = newGuardedCloudHTTPClient(ctx, storer)
	}

	var client *azblob.Client
	var err error

	switch authMode {
	case "connection_string":
		if strings.TrimSpace(cfg.ConnectionString) == "" {
			return nil, fmt.Errorf("Azure Storage connection string is required")
		}
		client, err = azblob.NewClientFromConnectionString(cfg.ConnectionString, opts)
		if err != nil {
			return nil, fmt.Errorf("failed to initialize Azure Blob client from connection string: %w", err)
		}
	case "account_key":
		if strings.TrimSpace(cfg.AccountName) == "" || strings.TrimSpace(cfg.AccountKey) == "" {
			return nil, fmt.Errorf("Azure Storage account name and account key are required")
		}
		serviceURL := endpoint
		if serviceURL == "" {
			serviceURL = fmt.Sprintf("https://%s.blob.core.windows.net", cfg.AccountName)
		}
		cred, credErr := azblob.NewSharedKeyCredential(cfg.AccountName, cfg.AccountKey)
		if credErr != nil {
			return nil, fmt.Errorf("invalid Azure Storage shared key credential: %w", credErr)
		}
		client, err = azblob.NewClientWithSharedKeyCredential(serviceURL, cred, opts)
		if err != nil {
			return nil, fmt.Errorf("failed to initialize Azure Blob client: %w", err)
		}
	case "sas_token":
		sas := strings.TrimPrefix(strings.TrimSpace(cfg.SASToken), "?")
		if sas == "" {
			return nil, fmt.Errorf("Azure Storage SAS token is required")
		}
		serviceURL := endpoint
		if serviceURL == "" {
			if strings.TrimSpace(cfg.AccountName) == "" {
				return nil, fmt.Errorf("Azure Storage account name or endpoint is required for SAS auth")
			}
			serviceURL = fmt.Sprintf("https://%s.blob.core.windows.net", cfg.AccountName)
		}
		sasURL := serviceURL + "?" + sas
		client, err = azblob.NewClientWithNoCredential(sasURL, opts)
		if err != nil {
			return nil, fmt.Errorf("failed to initialize Azure Blob SAS client: %w", err)
		}
	default:
		return nil, fmt.Errorf("unsupported Azure Storage auth mode %q", cfg.AuthMode)
	}

	cleanPrefix := strings.Trim(strings.ReplaceAll(prefix, "\\", "/"), "/")
	if cleanPrefix == "" {
		cleanPrefix = "MundusBackups"
	}
	cleanPrefix += "/"

	return &AzureStorage{
		client:     client,
		container:  container,
		prefix:     cleanPrefix,
		serviceURL: strings.TrimRight(client.URL(), "/"),
	}, nil
}

func (s *AzureStorage) blobName(filename string) string {
	return s.prefix + strings.TrimLeft(filename, "/")
}

func (s *AzureStorage) ensureContainer(ctx context.Context) {
	_, err := s.client.CreateContainer(ctx, s.container, nil)
	if err != nil && !bloberror.HasCode(err, bloberror.ContainerAlreadyExists) {
		// Ignore permission errors (e.g. container-scoped SAS) and let the actual blob call report issues
		_ = err
	}
}

// List returns metadata for all blobs under the configured container and prefix.
func (s *AzureStorage) List() ([]BackupMeta, error) {
	ctx := context.Background()
	pager := s.client.NewListBlobsFlatPager(s.container, &azblob.ListBlobsFlatOptions{
		Prefix: &s.prefix,
	})

	var backups []BackupMeta
	for pager.More() {
		page, err := pager.NextPage(ctx)
		if err != nil {
			if bloberror.HasCode(err, bloberror.ContainerNotFound) {
				return nil, nil
			}
			return nil, fmt.Errorf("failed to list Azure blobs: %w", err)
		}
		for _, blob := range page.Segment.BlobItems {
			if blob.Name == nil || *blob.Name == s.prefix {
				continue
			}
			filename := path.Base(*blob.Name)
			if filename == "" || filename == "." {
				continue
			}
			var size int64
			var modified time.Time
			if blob.Properties != nil {
				if blob.Properties.ContentLength != nil {
					size = *blob.Properties.ContentLength
				}
				if blob.Properties.LastModified != nil {
					modified = *blob.Properties.LastModified
				}
			}
			backups = append(backups, BackupMeta{
				Filename:  filename,
				Size:      size,
				CreatedAt: modified,
			})
		}
	}
	return backups, nil
}

// Write uploads a backup blob to Azure Storage.
func (s *AzureStorage) Write(name string, data io.Reader) error {
	ctx := context.Background()
	s.ensureContainer(ctx)

	payload, err := io.ReadAll(data)
	if err != nil {
		return fmt.Errorf("failed to read backup payload: %w", err)
	}
	if _, err := s.client.UploadBuffer(ctx, s.container, s.blobName(name), payload, nil); err != nil {
		return fmt.Errorf("failed to upload backup to Azure Storage: %w", err)
	}
	return nil
}

// Read downloads a backup blob from Azure Storage.
func (s *AzureStorage) Read(filename string) (io.ReadCloser, error) {
	ctx := context.Background()
	resp, err := s.client.DownloadStream(ctx, s.container, s.blobName(filename), nil)
	if err != nil {
		return nil, fmt.Errorf("failed to download backup from Azure Storage: %w", err)
	}
	return resp.Body, nil
}

// Delete removes a backup blob from Azure Storage.
func (s *AzureStorage) Delete(filename string) error {
	ctx := context.Background()
	if _, err := s.client.DeleteBlob(ctx, s.container, s.blobName(filename), nil); err != nil {
		if bloberror.HasCode(err, bloberror.BlobNotFound, bloberror.ContainerNotFound) {
			return nil
		}
		return fmt.Errorf("failed to delete backup from Azure Storage: %w", err)
	}
	return nil
}

// GetPath returns empty string for Azure Storage.
func (s *AzureStorage) GetPath(_ string) string {
	return ""
}

// GetStorageLocation returns the Azure Blob container URL.
func (s *AzureStorage) GetStorageLocation() (string, string) {
	base := strings.SplitN(s.serviceURL, "?", 2)[0]
	return fmt.Sprintf("%s/%s", strings.TrimRight(base, "/"), s.container), "url"
}

// Ensure AzureStorage satisfies http.Client guarded transport check (no-op helper for clarity).
var _ = http.StatusOK
