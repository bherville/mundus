package backup

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strings"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"gitlab.com/bherville/mundus/libs/core/privacy"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// S3Storage implements Storage for an S3-compatible backend.
type S3Storage struct {
	client *s3.Client
	bucket string
	prefix string
}

// NewS3Storage creates a new S3Storage using the provided config.
func NewS3Storage(ctx context.Context, cfg store.S3Config, prefix string) (*S3Storage, error) {
	return NewS3StorageWithStorer(ctx, cfg, prefix, nil)
}

// NewS3StorageWithStorer creates a new S3Storage whose HTTP transport is guarded by privacy.ServiceCloudBackups.
func NewS3StorageWithStorer(ctx context.Context, cfg store.S3Config, prefix string, storer store.LocalStorer) (*S3Storage, error) {
	if cfg.Bucket == "" {
		return nil, fmt.Errorf("S3 bucket not configured")
	}
	if cfg.Region == "" {
		cfg.Region = "us-east-1"
	}

	customResolver := aws.EndpointResolverWithOptionsFunc(func(service, region string, options ...interface{}) (aws.Endpoint, error) {
		if cfg.Endpoint != "" {
			return aws.Endpoint{
				PartitionID:       "aws",
				URL:               cfg.Endpoint,
				SigningRegion:     cfg.Region,
				HostnameImmutable: true,
			}, nil
		}
		// returning EndpointNotFoundError will allow the service to fall back to its default resolution
		return aws.Endpoint{}, &aws.EndpointNotFoundError{}
	})

	loadOpts := []func(*config.LoadOptions) error{
		config.WithRegion(cfg.Region),
		config.WithEndpointResolverWithOptions(customResolver),
		config.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(cfg.AccessKey, cfg.SecretKey, "")),
	}
	if storer != nil {
		loadOpts = append(loadOpts, config.WithHTTPClient(&http.Client{
			Transport: privacy.NewGuardedTransport(http.DefaultTransport, storerPrivacyChecker{storer: storer}, privacy.ServiceCloudBackups),
		}))
	}

	awsCfg, err := config.LoadDefaultConfig(ctx, loadOpts...)
	if err != nil {
		return nil, fmt.Errorf("failed to load AWS config: %w", err)
	}

	client := s3.NewFromConfig(awsCfg)

	if prefix == "" {
		prefix = "MundusBackups"
	}
	if !strings.HasSuffix(prefix, "/") {
		prefix += "/"
	}

	return &S3Storage{
		client: client,
		bucket: cfg.Bucket,
		prefix: prefix,
	}, nil
}

// List returns metadata for all backups in the S3 bucket.
func (s *S3Storage) List() ([]BackupMeta, error) {
	ctx := context.Background()
	output, err := s.client.ListObjectsV2(ctx, &s3.ListObjectsV2Input{
		Bucket: aws.String(s.bucket),
		Prefix: aws.String(s.prefix),
	})
	if err != nil {
		return nil, fmt.Errorf("failed to list S3 objects: %w", err)
	}

	var backups []BackupMeta
	for _, obj := range output.Contents {
		// Extract filename from "prefix/filename.zip"
		filename := filepath.Base(*obj.Key)
		
		// If object key matches prefix exactly, it's just the directory marker itself
		if *obj.Key == s.prefix || filename == "" {
			continue
		}

		backups = append(backups, BackupMeta{
			Filename:  filename,
			Size:      *obj.Size,
			CreatedAt: *obj.LastModified,
		})
	}

	return backups, nil
}

// Write streams data to a new backup file in S3.
func (s *S3Storage) Write(name string, data io.Reader) error {
	ctx := context.Background()
	key := s.prefix + name

	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
		Body:   data,
	})
	if err != nil {
		return fmt.Errorf("failed to upload backup to S3: %w", err)
	}

	return nil
}

// Read opens a backup file from S3 for reading.
func (s *S3Storage) Read(filename string) (io.ReadCloser, error) {
	ctx := context.Background()
	key := s.prefix + filename

	output, err := s.client.GetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return nil, fmt.Errorf("failed to download backup from S3: %w", err)
	}

	return output.Body, nil
}

// Delete removes a backup file from S3.
func (s *S3Storage) Delete(filename string) error {
	ctx := context.Background()
	key := s.prefix + filename

	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return fmt.Errorf("failed to delete backup from S3: %w", err)
	}

	return nil
}

// GetPath returns empty string for S3 as there is no local path.
func (s *S3Storage) GetPath(filename string) string {
	return ""
}

// GetStorageLocation returns the AWS Console URL for the S3 bucket.
func (s *S3Storage) GetStorageLocation() (string, string) {
	return fmt.Sprintf("https://s3.console.aws.amazon.com/s3/buckets/%s?prefix=%s", s.bucket, s.prefix), "url"
}
