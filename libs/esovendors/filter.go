package esovendors

import (
	"context"
	"strings"
)

// Provider retrieves current or historical vendor rotations.
type Provider interface {
	Name() string
	FetchCurrent(ctx context.Context) ([]VendorRotation, error)
	FetchVendorHistory(ctx context.Context, vendor VendorID, page int) ([]VendorRotation, error)
	FetchItemDetails(ctx context.Context, itemURL string) (*VendorItemDetails, error)
}

// FilterOptions defines search and filtering criteria across vendor rotations.
type FilterOptions struct {
	Query      string       // Search in item Name, SetName, Category, or Notes
	VendorID   VendorID     // Optional filter by vendor
	Currency   CurrencyType // Optional filter by currency accepted
	ActiveOnly bool         // Only return items from currently active rotations
}

// MatchedItem pairs a VendorItem with its parent rotation and vendor metadata.
type MatchedItem struct {
	Vendor   VendorMetadata `json:"vendor"`
	Rotation VendorRotation `json:"rotation"`
	Item     VendorItem     `json:"item"`
}

// FilterItems filters a list of rotations against the provided options.
func FilterItems(rotations []VendorRotation, opts FilterOptions) []MatchedItem {
	query := strings.ToLower(strings.TrimSpace(opts.Query))
	var matches []MatchedItem

	for _, rot := range rotations {
		if opts.VendorID != "" && rot.VendorID != opts.VendorID {
			continue
		}

		meta := GetMetadata(rot.VendorID)

		for _, item := range rot.Items {
			// Currency filter
			if opts.Currency != "" {
				hasCurrency := false
				for _, p := range item.Prices {
					if p.Currency == opts.Currency {
						hasCurrency = true
						break
					}
				}
				if !hasCurrency {
					continue
				}
			}

			// Text search query
			if query != "" {
				nameMatch := strings.Contains(strings.ToLower(item.Name), query)
				setMatch := strings.Contains(strings.ToLower(item.SetName), query)
				catMatch := strings.Contains(strings.ToLower(item.Category), query)
				slotMatch := strings.Contains(strings.ToLower(item.WeightOrSlot), query)
				notesMatch := strings.Contains(strings.ToLower(item.Notes), query)
				vendorMatch := strings.Contains(strings.ToLower(meta.Name), query) || strings.Contains(strings.ToLower(meta.Title), query)

				if !nameMatch && !setMatch && !catMatch && !slotMatch && !notesMatch && !vendorMatch {
					continue
				}
			}

			matches = append(matches, MatchedItem{
				Vendor:   meta,
				Rotation: rot,
				Item:     item,
			})
		}
	}

	return matches
}
