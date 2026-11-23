export namespace account {
	
	export class VendorsPreferences {
	    timezone?: string;
	    timeFormat?: string;
	
	    static createFrom(source: any = {}) {
	        return new VendorsPreferences(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.timezone = source["timezone"];
	        this.timeFormat = source["timeFormat"];
	    }
	}
	export class AccountPreferencesMap {
	    vendors?: VendorsPreferences;
	    desktop?: Record<string, any>;
	
	    static createFrom(source: any = {}) {
	        return new AccountPreferencesMap(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.vendors = this.convertValues(source["vendors"], VendorsPreferences);
	        this.desktop = source["desktop"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class AccountPreferences {
	    timezone: string;
	    time_format: string;
	    preferences: AccountPreferencesMap;
	    updated_at?: number;
	
	    static createFrom(source: any = {}) {
	        return new AccountPreferences(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.timezone = source["timezone"];
	        this.time_format = source["time_format"];
	        this.preferences = this.convertValues(source["preferences"], AccountPreferencesMap);
	        this.updated_at = source["updated_at"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class LinkedProvider {
	    provider: string;
	    account_id: string;
	    scopes: string[];
	    linked_at: string;
	    has_drive_scope?: boolean;
	    has_onedrive_scope?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new LinkedProvider(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.provider = source["provider"];
	        this.account_id = source["account_id"];
	        this.scopes = source["scopes"];
	        this.linked_at = source["linked_at"];
	        this.has_drive_scope = source["has_drive_scope"];
	        this.has_onedrive_scope = source["has_onedrive_scope"];
	        this.has_onedrive_scope = source["has_onedrive_scope"];
	    }
	}
	export class AccountSession {
	    user_id: string;
	    auth_user_id: string;
	    handle: string;
	    display_name: string;
	    email: string;
	    email_verified: boolean;
	    image: string;
	    auth_method: string;
	    linked_providers: LinkedProvider[];
	
	    static createFrom(source: any = {}) {
	        return new AccountSession(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.user_id = source["user_id"];
	        this.auth_user_id = source["auth_user_id"];
	        this.handle = source["handle"];
	        this.display_name = source["display_name"];
	        this.email = source["email"];
	        this.email_verified = source["email_verified"];
	        this.image = source["image"];
	        this.auth_method = source["auth_method"];
	        this.linked_providers = this.convertValues(source["linked_providers"], LinkedProvider);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class LinkLegacyResponse {
	    success: boolean;
	    user_id: string;
	    handle: string;
	    display_name: string;
	
	    static createFrom(source: any = {}) {
	        return new LinkLegacyResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.success = source["success"];
	        this.user_id = source["user_id"];
	        this.handle = source["handle"];
	        this.display_name = source["display_name"];
	    }
	}
	

}

export namespace backup {
	
	export class BackupMeta {
	    filename: string;
	    size: number;
	    // Go type: time
	    created_at: any;
	    location?: string;
	    destinations?: string[];
	    providers?: string[];
	    encrypted: boolean;
	    included_sections?: string[];
	    device_name?: string;
	    revision?: number;
	
	    static createFrom(source: any = {}) {
	        return new BackupMeta(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.size = source["size"];
	        this.created_at = this.convertValues(source["created_at"], null);
	        this.location = source["location"];
	        this.destinations = source["destinations"];
	        this.providers = source["providers"];
	        this.encrypted = source["encrypted"];
	        this.included_sections = source["included_sections"];
	        this.device_name = source["device_name"];
	        this.revision = source["revision"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DestinationSyncStatus {
	    destination_id: string;
	    destination_name: string;
	    provider: string;
	    state: string;
	    local_revision: number;
	    remote_revision: number;
	    last_synced_at?: string;
	    remote_device_name?: string;
	    remote_updated_at?: string;
	    error?: string;
	
	    static createFrom(source: any = {}) {
	        return new DestinationSyncStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.destination_id = source["destination_id"];
	        this.destination_name = source["destination_name"];
	        this.provider = source["provider"];
	        this.state = source["state"];
	        this.local_revision = source["local_revision"];
	        this.remote_revision = source["remote_revision"];
	        this.last_synced_at = source["last_synced_at"];
	        this.remote_device_name = source["remote_device_name"];
	        this.remote_updated_at = source["remote_updated_at"];
	        this.error = source["error"];
	    }
	}
	export class DestinationSyncResult {
	    destination_id: string;
	    destination_name: string;
	    provider: string;
	    action: string;
	    revision: number;
	    error?: string;
	
	    static createFrom(source: any = {}) {
	        return new DestinationSyncResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.destination_id = source["destination_id"];
	        this.destination_name = source["destination_name"];
	        this.provider = source["provider"];
	        this.action = source["action"];
	        this.revision = source["revision"];
	        this.error = source["error"];
	    }
	}
	export class SyncStatus {
	    state: string;
	    local_revision: number;
	    remote_revision: number;
	    last_synced_at?: string;
	    remote_device_name?: string;
	    remote_updated_at?: string;
	    cloud_provider: string;
	    encrypted: boolean;
	    vault_unlocked: boolean;
	    included_sections: string[];
	    destinations?: DestinationSyncStatus[];
	
	    static createFrom(source: any = {}) {
	        return new SyncStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.state = source["state"];
	        this.local_revision = source["local_revision"];
	        this.remote_revision = source["remote_revision"];
	        this.last_synced_at = source["last_synced_at"];
	        this.remote_device_name = source["remote_device_name"];
	        this.remote_updated_at = source["remote_updated_at"];
	        this.cloud_provider = source["cloud_provider"];
	        this.encrypted = source["encrypted"];
	        this.vault_unlocked = source["vault_unlocked"];
	        this.included_sections = source["included_sections"];
	        this.destinations = this.convertValues(source["destinations"], DestinationSyncStatus);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace characters {
	
	export class CollectibleEntry {
	    category: string;
	    id?: number;
	    name: string;
	    icon?: string;
	    icon_url?: string;
	
	    static createFrom(source: any = {}) {
	        return new CollectibleEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.category = source["category"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.icon = source["icon"];
	        this.icon_url = source["icon_url"];
	    }
	}
	export class OutfitInfo {
	    index: number;
	    name?: string;
	
	    static createFrom(source: any = {}) {
	        return new OutfitInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.index = source["index"];
	        this.name = source["name"];
	    }
	}
	export class Appearance {
	    outfit?: OutfitInfo;
	    active?: Record<string, CollectibleEntry>;
	
	    static createFrom(source: any = {}) {
	        return new Appearance(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.outfit = this.convertValues(source["outfit"], OutfitInfo);
	        this.active = this.convertValues(source["active"], CollectibleEntry, true);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CaptureMarker {
	    char_id: string;
	    char_name?: string;
	    account_name?: string;
	    requested_at: number;
	    mode?: string;
	    seq: number;
	
	    static createFrom(source: any = {}) {
	        return new CaptureMarker(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.char_id = source["char_id"];
	        this.char_name = source["char_name"];
	        this.account_name = source["account_name"];
	        this.requested_at = source["requested_at"];
	        this.mode = source["mode"];
	        this.seq = source["seq"];
	    }
	}
	export class CaptureStatus {
	    addon_capture_mode: string;
	    auto_portrait_enabled: boolean;
	    screenshots_dir?: string;
	    last_marker?: CaptureMarker;
	    last_matched_key?: string;
	    // Go type: time
	    last_matched_at?: any;
	
	    static createFrom(source: any = {}) {
	        return new CaptureStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon_capture_mode = source["addon_capture_mode"];
	        this.auto_portrait_enabled = source["auto_portrait_enabled"];
	        this.screenshots_dir = source["screenshots_dir"];
	        this.last_marker = this.convertValues(source["last_marker"], CaptureMarker);
	        this.last_matched_key = source["last_matched_key"];
	        this.last_matched_at = this.convertValues(source["last_matched_at"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class PortraitRef {
	    source: string;
	    race_slug?: string;
	    gender?: string;
	    // Go type: time
	    updated_at?: any;
	    data_url?: string;
	
	    static createFrom(source: any = {}) {
	        return new PortraitRef(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.source = source["source"];
	        this.race_slug = source["race_slug"];
	        this.gender = source["gender"];
	        this.updated_at = this.convertValues(source["updated_at"], null);
	        this.data_url = source["data_url"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CompanionStatus {
	    def_id?: number;
	    collectible_id?: number;
	    slug: string;
	    name: string;
	    title?: string;
	    class?: string;
	    chapter?: string;
	    unlocked: boolean;
	    account_unlocked?: boolean;
	    is_active: boolean;
	    level?: number;
	    rapport?: number;
	    icon?: string;
	    icon_url?: string;
	    equipment?: EquippedItem[];
	
	    static createFrom(source: any = {}) {
	        return new CompanionStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.def_id = source["def_id"];
	        this.collectible_id = source["collectible_id"];
	        this.slug = source["slug"];
	        this.name = source["name"];
	        this.title = source["title"];
	        this.class = source["class"];
	        this.chapter = source["chapter"];
	        this.unlocked = source["unlocked"];
	        this.account_unlocked = source["account_unlocked"];
	        this.is_active = source["is_active"];
	        this.level = source["level"];
	        this.rapport = source["rapport"];
	        this.icon = source["icon"];
	        this.icon_url = source["icon_url"];
	        this.equipment = this.convertValues(source["equipment"], EquippedItem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CharacterCompanions {
	    active_id?: number;
	    active_slug?: string;
	    active_name?: string;
	    scanned: boolean;
	    unlocked_count: number;
	    total_count: number;
	    roster?: CompanionStatus[];
	    active_equipment?: EquippedItem[];
	
	    static createFrom(source: any = {}) {
	        return new CharacterCompanions(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.active_id = source["active_id"];
	        this.active_slug = source["active_slug"];
	        this.active_name = source["active_name"];
	        this.scanned = source["scanned"];
	        this.unlocked_count = source["unlocked_count"];
	        this.total_count = source["total_count"];
	        this.roster = this.convertValues(source["roster"], CompanionStatus);
	        this.active_equipment = this.convertValues(source["active_equipment"], EquippedItem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class EquippedItem {
	    slot: number;
	    slot_key: string;
	    slot_name: string;
	    name: string;
	    link?: string;
	    item_id?: number;
	    quality: number;
	    quality_name?: string;
	    trait?: string;
	    set_name?: string;
	    weight?: string;
	    item_type?: string;
	    sub_type?: string;
	    level?: number;
	    cp?: number;
	    enchant?: string;
	    condition?: number;
	    icon?: string;
	    icon_url?: string;
	
	    static createFrom(source: any = {}) {
	        return new EquippedItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.slot = source["slot"];
	        this.slot_key = source["slot_key"];
	        this.slot_name = source["slot_name"];
	        this.name = source["name"];
	        this.link = source["link"];
	        this.item_id = source["item_id"];
	        this.quality = source["quality"];
	        this.quality_name = source["quality_name"];
	        this.trait = source["trait"];
	        this.set_name = source["set_name"];
	        this.weight = source["weight"];
	        this.item_type = source["item_type"];
	        this.sub_type = source["sub_type"];
	        this.level = source["level"];
	        this.cp = source["cp"];
	        this.enchant = source["enchant"];
	        this.condition = source["condition"];
	        this.icon = source["icon"];
	        this.icon_url = source["icon_url"];
	    }
	}
	export class NamedID {
	    id?: number;
	    name?: string;
	    slug?: string;
	
	    static createFrom(source: any = {}) {
	        return new NamedID(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.slug = source["slug"];
	    }
	}
	export class Character {
	    key: string;
	    id?: string;
	    name: string;
	    account_name?: string;
	    server?: string;
	    zone?: string;
	    race: NamedID;
	    gender?: string;
	    alliance: NamedID;
	    class: NamedID;
	    level: number;
	    champion_points: number;
	    champion_earned?: number;
	    champion_spent?: number;
	    attributes?: Record<string, number>;
	    stats?: Record<string, number>;
	    equipment?: EquippedItem[];
	    appearance: Appearance;
	    active_mount?: CollectibleEntry;
	    active_non_combat_pet?: CollectibleEntry;
	    companions: CharacterCompanions;
	    portrait: PortraitRef;
	    tags?: string[];
	    role?: string;
	    environment?: string;
	    // Go type: time
	    scanned_at?: any;
	    data_level: string;
	
	    static createFrom(source: any = {}) {
	        return new Character(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.account_name = source["account_name"];
	        this.server = source["server"];
	        this.zone = source["zone"];
	        this.race = this.convertValues(source["race"], NamedID);
	        this.gender = source["gender"];
	        this.alliance = this.convertValues(source["alliance"], NamedID);
	        this.class = this.convertValues(source["class"], NamedID);
	        this.level = source["level"];
	        this.champion_points = source["champion_points"];
	        this.champion_earned = source["champion_earned"];
	        this.champion_spent = source["champion_spent"];
	        this.attributes = source["attributes"];
	        this.stats = source["stats"];
	        this.equipment = this.convertValues(source["equipment"], EquippedItem);
	        this.appearance = this.convertValues(source["appearance"], Appearance);
	        this.active_mount = this.convertValues(source["active_mount"], CollectibleEntry);
	        this.active_non_combat_pet = this.convertValues(source["active_non_combat_pet"], CollectibleEntry);
	        this.companions = this.convertValues(source["companions"], CharacterCompanions);
	        this.portrait = this.convertValues(source["portrait"], PortraitRef);
	        this.tags = source["tags"];
	        this.role = source["role"];
	        this.environment = source["environment"];
	        this.scanned_at = this.convertValues(source["scanned_at"], null);
	        this.data_level = source["data_level"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	
	
	
	
	export class ScreenshotInfo {
	    name: string;
	    path: string;
	    // Go type: time
	    mod_time: any;
	    size_bytes: number;
	
	    static createFrom(source: any = {}) {
	        return new ScreenshotInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.path = source["path"];
	        this.mod_time = this.convertValues(source["mod_time"], null);
	        this.size_bytes = source["size_bytes"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ShowcaseStatus {
	    advisor_installed: boolean;
	    characters_module_detected: boolean;
	    saved_variables_found: boolean;
	    saved_variables_path?: string;
	    capture: CaptureStatus;
	
	    static createFrom(source: any = {}) {
	        return new ShowcaseStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.advisor_installed = source["advisor_installed"];
	        this.characters_module_detected = source["characters_module_detected"];
	        this.saved_variables_found = source["saved_variables_found"];
	        this.saved_variables_path = source["saved_variables_path"];
	        this.capture = this.convertValues(source["capture"], CaptureStatus);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TagUpdateResult {
	    character: Character;
	    matched_profile_id?: string;
	    matched_profile_name?: string;
	    link_source?: string;
	    switched_profile_id?: string;
	    switched_profile_name?: string;
	    auto_switch_skipped?: string;
	    auto_switch_error?: string;
	
	    static createFrom(source: any = {}) {
	        return new TagUpdateResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.character = this.convertValues(source["character"], Character);
	        this.matched_profile_id = source["matched_profile_id"];
	        this.matched_profile_name = source["matched_profile_name"];
	        this.link_source = source["link_source"];
	        this.switched_profile_id = source["switched_profile_id"];
	        this.switched_profile_name = source["switched_profile_name"];
	        this.auto_switch_skipped = source["auto_switch_skipped"];
	        this.auto_switch_error = source["auto_switch_error"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace domain {
	
	export class CharacterScope {
	    key: string;
	    server: string;
	    name: string;
	    account_name: string;
	    is_custom?: boolean;
	    is_hidden?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new CharacterScope(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.server = source["server"];
	        this.name = source["name"];
	        this.account_name = source["account_name"];
	        this.is_custom = source["is_custom"];
	        this.is_hidden = source["is_hidden"];
	    }
	}
	export class AccountScope {
	    key: string;
	    name: string;
	    characters: CharacterScope[];
	    is_custom?: boolean;
	    is_hidden?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new AccountScope(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.name = source["name"];
	        this.characters = this.convertValues(source["characters"], CharacterScope);
	        this.is_custom = source["is_custom"];
	        this.is_hidden = source["is_hidden"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class LoadMetrics {
	    folder_size_bytes: number;
	    lua_file_count: number;
	    sv_size_bytes: number;
	    impact_score: number;
	    impact_level: string;
	    measured_load_ms?: number;
	
	    static createFrom(source: any = {}) {
	        return new LoadMetrics(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.folder_size_bytes = source["folder_size_bytes"];
	        this.lua_file_count = source["lua_file_count"];
	        this.sv_size_bytes = source["sv_size_bytes"];
	        this.impact_score = source["impact_score"];
	        this.impact_level = source["impact_level"];
	        this.measured_load_ms = source["measured_load_ms"];
	    }
	}
	export class AddonScreenshot {
	    url: string;
	    thumbnail_url: string;
	    title?: string;
	
	    static createFrom(source: any = {}) {
	        return new AddonScreenshot(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.url = source["url"];
	        this.thumbnail_url = source["thumbnail_url"];
	        this.title = source["title"];
	    }
	}
	export class AddonDependency {
	    name: string;
	    provider?: string;
	    id?: string;
	    url?: string;
	    version_requirement?: string;
	    optional?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new AddonDependency(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.provider = source["provider"];
	        this.id = source["id"];
	        this.url = source["url"];
	        this.version_requirement = source["version_requirement"];
	        this.optional = source["optional"];
	    }
	}
	export class AddonMetadata {
	    id: string;
	    name: string;
	    author: string;
	    version: string;
	    description: string;
	    category: string;
	    download_url: string;
	    url: string;
	    dependencies: string[];
	    structured_deps?: AddonDependency[];
	    sha256?: string;
	    changelog?: string;
	    changelog_url: string;
	    ignored?: boolean;
	    has_conflict?: boolean;
	    conflicts?: AddonMetadata[];
	    last_updated?: number;
	    provider_name?: string;
	    install_date?: number;
	    tags?: string[];
	    screenshots?: AddonScreenshot[];
	
	    static createFrom(source: any = {}) {
	        return new AddonMetadata(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.author = source["author"];
	        this.version = source["version"];
	        this.description = source["description"];
	        this.category = source["category"];
	        this.download_url = source["download_url"];
	        this.url = source["url"];
	        this.dependencies = source["dependencies"];
	        this.structured_deps = this.convertValues(source["structured_deps"], AddonDependency);
	        this.sha256 = source["sha256"];
	        this.changelog = source["changelog"];
	        this.changelog_url = source["changelog_url"];
	        this.ignored = source["ignored"];
	        this.has_conflict = source["has_conflict"];
	        this.conflicts = this.convertValues(source["conflicts"], AddonMetadata);
	        this.last_updated = source["last_updated"];
	        this.provider_name = source["provider_name"];
	        this.install_date = source["install_date"];
	        this.tags = source["tags"];
	        this.screenshots = this.convertValues(source["screenshots"], AddonScreenshot);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Addon {
	    metadata: AddonMetadata;
	    status: string;
	    installed_path: string;
	    is_enabled: boolean;
	    is_library?: boolean;
	    manifest_name?: string;
	    tags?: string[];
	    source_tags?: string[];
	    load_metrics?: LoadMetrics;
	
	    static createFrom(source: any = {}) {
	        return new Addon(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.metadata = this.convertValues(source["metadata"], AddonMetadata);
	        this.status = source["status"];
	        this.installed_path = source["installed_path"];
	        this.is_enabled = source["is_enabled"];
	        this.is_library = source["is_library"];
	        this.manifest_name = source["manifest_name"];
	        this.tags = source["tags"];
	        this.source_tags = source["source_tags"];
	        this.load_metrics = this.convertValues(source["load_metrics"], LoadMetrics);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class AddonScopes {
	    accounts: AccountScope[];
	    characters: CharacterScope[];
	
	    static createFrom(source: any = {}) {
	        return new AddonScopes(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.accounts = this.convertValues(source["accounts"], AccountScope);
	        this.characters = this.convertValues(source["characters"], CharacterScope);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class FollowedAuthor {
	    provider: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new FollowedAuthor(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.provider = source["provider"];
	        this.name = source["name"];
	    }
	}
	export class AuthorLink {
	    id: string;
	    alias: string;
	    authors: FollowedAuthor[];
	
	    static createFrom(source: any = {}) {
	        return new AuthorLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.alias = source["alias"];
	        this.authors = this.convertValues(source["authors"], FollowedAuthor);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Category {
	    id: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new Category(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	    }
	}
	export class CharacterAutoSwitchConfig {
	    enabled: boolean;
	    mappings?: Record<string, string>;
	    migrated_to_profile_tags?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new CharacterAutoSwitchConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.enabled = source["enabled"];
	        this.mappings = source["mappings"];
	        this.migrated_to_profile_tags = source["migrated_to_profile_tags"];
	    }
	}
	
	export class CharacterTags {
	    tags?: string[];
	    tags_migrated?: boolean;
	    role?: string;
	    environment?: string;
	
	    static createFrom(source: any = {}) {
	        return new CharacterTags(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tags = source["tags"];
	        this.tags_migrated = source["tags_migrated"];
	        this.role = source["role"];
	        this.environment = source["environment"];
	    }
	}
	export class DependencyNode {
	    addon: Addon;
	    dependent_dirs: string[];
	    dependency_dirs: string[];
	
	    static createFrom(source: any = {}) {
	        return new DependencyNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = this.convertValues(source["addon"], Addon);
	        this.dependent_dirs = source["dependent_dirs"];
	        this.dependency_dirs = source["dependency_dirs"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DependencyGraph {
	    nodes: Record<string, DependencyNode>;
	    orphans: Addon[];
	
	    static createFrom(source: any = {}) {
	        return new DependencyGraph(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.nodes = this.convertValues(source["nodes"], DependencyNode, true);
	        this.orphans = this.convertValues(source["orphans"], Addon);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class ErrorLogEntry {
	    message: string;
	    timestamp: number;
	    count: number;
	    suspected_addon?: string;
	
	    static createFrom(source: any = {}) {
	        return new ErrorLogEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.message = source["message"];
	        this.timestamp = source["timestamp"];
	        this.count = source["count"];
	        this.suspected_addon = source["suspected_addon"];
	    }
	}
	
	export class HookCaller {
	    addon: string;
	    line: string;
	    count: number;
	    timestamp: number;
	
	    static createFrom(source: any = {}) {
	        return new HookCaller(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = source["addon"];
	        this.line = source["line"];
	        this.count = source["count"];
	        this.timestamp = source["timestamp"];
	    }
	}
	export class HookCollision {
	    target: string;
	    type: string;
	    callers: HookCaller[];
	
	    static createFrom(source: any = {}) {
	        return new HookCollision(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.target = source["target"];
	        this.type = source["type"];
	        this.callers = this.convertValues(source["callers"], HookCaller);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class ProviderInfo {
	    id: string;
	    name: string;
	    is_default: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ProviderInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.is_default = source["is_default"];
	    }
	}
	export class RuntimeEventMetric {
	    event_name: string;
	    source_type: string;
	    total_ms: number;
	    call_count: number;
	    avg_ms: number;
	    max_ms: number;
	    spike_count: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeEventMetric(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.event_name = source["event_name"];
	        this.source_type = source["source_type"];
	        this.total_ms = source["total_ms"];
	        this.call_count = source["call_count"];
	        this.avg_ms = source["avg_ms"];
	        this.max_ms = source["max_ms"];
	        this.spike_count = source["spike_count"];
	    }
	}
	export class RuntimeAddonSummary {
	    addon: string;
	    total_ms: number;
	    call_count: number;
	    avg_ms: number;
	    max_ms: number;
	    spike_count: number;
	    last_seen_at: number;
	    top_event?: string;
	    events?: RuntimeEventMetric[];
	
	    static createFrom(source: any = {}) {
	        return new RuntimeAddonSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = source["addon"];
	        this.total_ms = source["total_ms"];
	        this.call_count = source["call_count"];
	        this.avg_ms = source["avg_ms"];
	        this.max_ms = source["max_ms"];
	        this.spike_count = source["spike_count"];
	        this.last_seen_at = source["last_seen_at"];
	        this.top_event = source["top_event"];
	        this.events = this.convertValues(source["events"], RuntimeEventMetric);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class RuntimeEventSuspect {
	    addon: string;
	    addon_folder: string;
	    events: string[];
	    match_count: number;
	    sample_file?: string;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeEventSuspect(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = source["addon"];
	        this.addon_folder = source["addon_folder"];
	        this.events = source["events"];
	        this.match_count = source["match_count"];
	        this.sample_file = source["sample_file"];
	    }
	}
	export class RuntimeTrendAddonSample {
	    addon: string;
	    total_ms: number;
	    spike_count: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeTrendAddonSample(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = source["addon"];
	        this.total_ms = source["total_ms"];
	        this.spike_count = source["spike_count"];
	    }
	}
	export class RuntimeTrendPoint {
	    timestamp: number;
	    avg_frame_ms: number;
	    max_frame_ms: number;
	    spike_count: number;
	    frame_count: number;
	    memory_kb: number;
	    top_addons?: RuntimeTrendAddonSample[];
	
	    static createFrom(source: any = {}) {
	        return new RuntimeTrendPoint(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.timestamp = source["timestamp"];
	        this.avg_frame_ms = source["avg_frame_ms"];
	        this.max_frame_ms = source["max_frame_ms"];
	        this.spike_count = source["spike_count"];
	        this.frame_count = source["frame_count"];
	        this.memory_kb = source["memory_kb"];
	        this.top_addons = this.convertValues(source["top_addons"], RuntimeTrendAddonSample);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RuntimeSpikeContributor {
	    addon: string;
	    source_type: string;
	    event_name: string;
	    duration_ms: number;
	    calls: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeSpikeContributor(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = source["addon"];
	        this.source_type = source["source_type"];
	        this.event_name = source["event_name"];
	        this.duration_ms = source["duration_ms"];
	        this.calls = source["calls"];
	    }
	}
	export class RuntimeSpike {
	    timestamp: number;
	    game_time_ms: number;
	    frame_ms: number;
	    attributed_ms: number;
	    unattributed_ms: number;
	    gc_delta_kb: number;
	    memory_kb: number;
	    zone: string;
	    in_combat: boolean;
	    contributors?: RuntimeSpikeContributor[];
	    suspected_addons?: RuntimeEventSuspect[];
	
	    static createFrom(source: any = {}) {
	        return new RuntimeSpike(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.timestamp = source["timestamp"];
	        this.game_time_ms = source["game_time_ms"];
	        this.frame_ms = source["frame_ms"];
	        this.attributed_ms = source["attributed_ms"];
	        this.unattributed_ms = source["unattributed_ms"];
	        this.gc_delta_kb = source["gc_delta_kb"];
	        this.memory_kb = source["memory_kb"];
	        this.zone = source["zone"];
	        this.in_combat = source["in_combat"];
	        this.contributors = this.convertValues(source["contributors"], RuntimeSpikeContributor);
	        this.suspected_addons = this.convertValues(source["suspected_addons"], RuntimeEventSuspect);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RuntimeSessionInfo {
	    mode: string;
	    started_at: number;
	    ended_at: number;
	    spike_threshold_ms: number;
	    total_frames: number;
	    spike_frames: number;
	    avg_frame_ms: number;
	    max_frame_ms: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeSessionInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.mode = source["mode"];
	        this.started_at = source["started_at"];
	        this.ended_at = source["ended_at"];
	        this.spike_threshold_ms = source["spike_threshold_ms"];
	        this.total_frames = source["total_frames"];
	        this.spike_frames = source["spike_frames"];
	        this.avg_frame_ms = source["avg_frame_ms"];
	        this.max_frame_ms = source["max_frame_ms"];
	    }
	}
	export class RuntimeProfilerSettings {
	    continuous: boolean;
	    spike_threshold_ms: number;
	    max_stored_spikes: number;
	    trend_interval_sec: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimeProfilerSettings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.continuous = source["continuous"];
	        this.spike_threshold_ms = source["spike_threshold_ms"];
	        this.max_stored_spikes = source["max_stored_spikes"];
	        this.trend_interval_sec = source["trend_interval_sec"];
	    }
	}
	export class RuntimePerformanceData {
	    settings: RuntimeProfilerSettings;
	    sessions?: RuntimeSessionInfo[];
	    addon_summaries?: RuntimeAddonSummary[];
	    spikes?: RuntimeSpike[];
	    trends?: RuntimeTrendPoint[];
	    total_spikes: number;
	    worst_spike_ms: number;
	    avg_frame_ms: number;
	    top_culprit_addon?: string;
	    last_updated: number;
	
	    static createFrom(source: any = {}) {
	        return new RuntimePerformanceData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.settings = this.convertValues(source["settings"], RuntimeProfilerSettings);
	        this.sessions = this.convertValues(source["sessions"], RuntimeSessionInfo);
	        this.addon_summaries = this.convertValues(source["addon_summaries"], RuntimeAddonSummary);
	        this.spikes = this.convertValues(source["spikes"], RuntimeSpike);
	        this.trends = this.convertValues(source["trends"], RuntimeTrendPoint);
	        this.total_spikes = source["total_spikes"];
	        this.worst_spike_ms = source["worst_spike_ms"];
	        this.avg_frame_ms = source["avg_frame_ms"];
	        this.top_culprit_addon = source["top_culprit_addon"];
	        this.last_updated = source["last_updated"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	
	
	
	export class VendorWatchItem {
	    id: string;
	    pattern: string;
	    vendor_id?: string;
	    // Go type: time
	    created_at: any;
	
	    static createFrom(source: any = {}) {
	        return new VendorWatchItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.pattern = source["pattern"];
	        this.vendor_id = source["vendor_id"];
	        this.created_at = this.convertValues(source["created_at"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace esoui {
	
	export class APICompatibility {
	    version: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new APICompatibility(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.version = source["version"];
	        this.name = source["name"];
	    }
	}
	export class APIAddon {
	    UID: string;
	    UIName: string;
	    UIAuthorName: string;
	    UIVersion: string;
	    UIDescription: string;
	    UICATID: string;
	    UICompatibility: APICompatibility[];
	    UIDate: number;
	    UIDownloadTotal: string;
	    UIFileInfoURL: string;
	    UIDownload: string;
	    UIDir: string[];
	    UIChangeLog: string;
	
	    static createFrom(source: any = {}) {
	        return new APIAddon(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.UID = source["UID"];
	        this.UIName = source["UIName"];
	        this.UIAuthorName = source["UIAuthorName"];
	        this.UIVersion = source["UIVersion"];
	        this.UIDescription = source["UIDescription"];
	        this.UICATID = source["UICATID"];
	        this.UICompatibility = this.convertValues(source["UICompatibility"], APICompatibility);
	        this.UIDate = source["UIDate"];
	        this.UIDownloadTotal = source["UIDownloadTotal"];
	        this.UIFileInfoURL = source["UIFileInfoURL"];
	        this.UIDownload = source["UIDownload"];
	        this.UIDir = source["UIDir"];
	        this.UIChangeLog = source["UIChangeLog"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace esovendors {
	
	export class Price {
	    amount: number;
	    currency: string;
	
	    static createFrom(source: any = {}) {
	        return new Price(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.amount = source["amount"];
	        this.currency = source["currency"];
	    }
	}
	export class OwnershipStatus {
	    status: string;
	    source?: string;
	    detail?: string;
	
	    static createFrom(source: any = {}) {
	        return new OwnershipStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.status = source["status"];
	        this.source = source["source"];
	        this.detail = source["detail"];
	    }
	}
	export class VendorItemDetails {
	    item_url: string;
	    name: string;
	    quality?: string;
	    bind_type?: string;
	    category?: string;
	    set_name?: string;
	    slot?: string;
	    armor_type?: string;
	    description?: string;
	    bonuses?: string[];
	    dimensions?: string;
	    source_info?: string;
	    icon_url?: string;
	    updated_at: string;
	
	    static createFrom(source: any = {}) {
	        return new VendorItemDetails(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.item_url = source["item_url"];
	        this.name = source["name"];
	        this.quality = source["quality"];
	        this.bind_type = source["bind_type"];
	        this.category = source["category"];
	        this.set_name = source["set_name"];
	        this.slot = source["slot"];
	        this.armor_type = source["armor_type"];
	        this.description = source["description"];
	        this.bonuses = source["bonuses"];
	        this.dimensions = source["dimensions"];
	        this.source_info = source["source_info"];
	        this.icon_url = source["icon_url"];
	        this.updated_at = source["updated_at"];
	    }
	}
	export class VendorMetadata {
	    id: string;
	    name: string;
	    title: string;
	    location: string;
	    zone: string;
	    schedule: string;
	    currencies: string[];
	    description: string;
	
	    static createFrom(source: any = {}) {
	        return new VendorMetadata(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.title = source["title"];
	        this.location = source["location"];
	        this.zone = source["zone"];
	        this.schedule = source["schedule"];
	        this.currencies = source["currencies"];
	        this.description = source["description"];
	    }
	}
	export class VendorScheduleStatus {
	    vendor_id: string;
	    is_active: boolean;
	    // Go type: time
	    current_cycle_start: any;
	    // Go type: time
	    current_cycle_end: any;
	    // Go type: time
	    next_reset_time: any;
	    remaining: number;
	    formatted_duration: string;
	
	    static createFrom(source: any = {}) {
	        return new VendorScheduleStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.vendor_id = source["vendor_id"];
	        this.is_active = source["is_active"];
	        this.current_cycle_start = this.convertValues(source["current_cycle_start"], null);
	        this.current_cycle_end = this.convertValues(source["current_cycle_end"], null);
	        this.next_reset_time = this.convertValues(source["next_reset_time"], null);
	        this.remaining = source["remaining"];
	        this.formatted_duration = source["formatted_duration"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace feedback {
	
	export class CapturedFieldDisclosure {
	    key: string;
	    label: string;
	    value: string;
	    included: boolean;
	    category: string;
	
	    static createFrom(source: any = {}) {
	        return new CapturedFieldDisclosure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.label = source["label"];
	        this.value = source["value"];
	        this.included = source["included"];
	        this.category = source["category"];
	    }
	}
	export class CategoryOption {
	    id: string;
	    label: string;
	    description: string;
	    gitlab_label: string;
	
	    static createFrom(source: any = {}) {
	        return new CategoryOption(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	        this.description = source["description"];
	        this.gitlab_label = source["gitlab_label"];
	    }
	}
	export class DefaultsResponse {
	    app_version: string;
	    submitted_at_iso: string;
	    submitted_at_local: string;
	    os: string;
	    arch: string;
	    os_version?: string;
	    cpu_model?: string;
	    cpu_cores?: number;
	    memory_gb?: string;
	    categories: CategoryOption[];
	    feedback_enabled: boolean;
	    feedback_metadata_mode: string;
	    include_version_info: boolean;
	    include_system_info: boolean;
	    include_diagnostics: boolean;
	    contact_handle?: string;
	    account_handle?: string;
	    gitlab_linked: boolean;
	
	    static createFrom(source: any = {}) {
	        return new DefaultsResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.app_version = source["app_version"];
	        this.submitted_at_iso = source["submitted_at_iso"];
	        this.submitted_at_local = source["submitted_at_local"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	        this.os_version = source["os_version"];
	        this.cpu_model = source["cpu_model"];
	        this.cpu_cores = source["cpu_cores"];
	        this.memory_gb = source["memory_gb"];
	        this.categories = this.convertValues(source["categories"], CategoryOption);
	        this.feedback_enabled = source["feedback_enabled"];
	        this.feedback_metadata_mode = source["feedback_metadata_mode"];
	        this.include_version_info = source["include_version_info"];
	        this.include_system_info = source["include_system_info"];
	        this.include_diagnostics = source["include_diagnostics"];
	        this.contact_handle = source["contact_handle"];
	        this.account_handle = source["account_handle"];
	        this.gitlab_linked = source["gitlab_linked"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DiagnosticsSummary {
	    total_installed: number;
	    total_enabled: number;
	    total_impact_score: number;
	    error_log_count: number;
	    hook_collision_count: number;
	    profiler_installed: boolean;
	    reporter_installed: boolean;
	    inspector_installed: boolean;
	    recent_errors?: string[];
	
	    static createFrom(source: any = {}) {
	        return new DiagnosticsSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total_installed = source["total_installed"];
	        this.total_enabled = source["total_enabled"];
	        this.total_impact_score = source["total_impact_score"];
	        this.error_log_count = source["error_log_count"];
	        this.hook_collision_count = source["hook_collision_count"];
	        this.profiler_installed = source["profiler_installed"];
	        this.reporter_installed = source["reporter_installed"];
	        this.inspector_installed = source["inspector_installed"];
	        this.recent_errors = source["recent_errors"];
	    }
	}
	export class SubmittedAuthor {
	    handle: string;
	    gitlab_linked: boolean;
	    gitlab_username?: string;
	
	    static createFrom(source: any = {}) {
	        return new SubmittedAuthor(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.handle = source["handle"];
	        this.gitlab_linked = source["gitlab_linked"];
	        this.gitlab_username = source["gitlab_username"];
	    }
	}
	export class SubmitResponse {
	    issue_iid: number;
	    issue_url: string;
	    title: string;
	    submitted_as?: SubmittedAuthor;
	
	    static createFrom(source: any = {}) {
	        return new SubmitResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.issue_iid = source["issue_iid"];
	        this.issue_url = source["issue_url"];
	        this.title = source["title"];
	        this.submitted_as = this.convertValues(source["submitted_as"], SubmittedAuthor);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class TicketPreview {
	    formatted_title: string;
	    formatted_markdown: string;
	    gitlab_new_issue_url: string;
	    labels: string[];
	    captured_fields: CapturedFieldDisclosure[];
	    app_version?: string;
	    submitted_at_iso?: string;
	    submitted_at_local?: string;
	    os?: string;
	    arch?: string;
	    os_version?: string;
	    cpu_model?: string;
	    cpu_cores?: number;
	    memory_gb?: string;
	    display?: string;
	
	    static createFrom(source: any = {}) {
	        return new TicketPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.formatted_title = source["formatted_title"];
	        this.formatted_markdown = source["formatted_markdown"];
	        this.gitlab_new_issue_url = source["gitlab_new_issue_url"];
	        this.labels = source["labels"];
	        this.captured_fields = this.convertValues(source["captured_fields"], CapturedFieldDisclosure);
	        this.app_version = source["app_version"];
	        this.submitted_at_iso = source["submitted_at_iso"];
	        this.submitted_at_local = source["submitted_at_local"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	        this.os_version = source["os_version"];
	        this.cpu_model = source["cpu_model"];
	        this.cpu_cores = source["cpu_cores"];
	        this.memory_gb = source["memory_gb"];
	        this.display = source["display"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TicketRequest {
	    category: string;
	    title: string;
	    description: string;
	    steps_to_reproduce?: string;
	    expected_behavior?: string;
	    contact_handle?: string;
	    include_version_info: boolean;
	    include_system_info: boolean;
	    include_diagnostics: boolean;
	    app_version?: string;
	    submitted_at_iso?: string;
	    submitted_at_local?: string;
	    os?: string;
	    arch?: string;
	    os_version?: string;
	    cpu_model?: string;
	    cpu_cores?: number;
	    memory_gb?: string;
	    display?: string;
	    diagnostics?: DiagnosticsSummary;
	
	    static createFrom(source: any = {}) {
	        return new TicketRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.category = source["category"];
	        this.title = source["title"];
	        this.description = source["description"];
	        this.steps_to_reproduce = source["steps_to_reproduce"];
	        this.expected_behavior = source["expected_behavior"];
	        this.contact_handle = source["contact_handle"];
	        this.include_version_info = source["include_version_info"];
	        this.include_system_info = source["include_system_info"];
	        this.include_diagnostics = source["include_diagnostics"];
	        this.app_version = source["app_version"];
	        this.submitted_at_iso = source["submitted_at_iso"];
	        this.submitted_at_local = source["submitted_at_local"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	        this.os_version = source["os_version"];
	        this.cpu_model = source["cpu_model"];
	        this.cpu_cores = source["cpu_cores"];
	        this.memory_gb = source["memory_gb"];
	        this.display = source["display"];
	        this.diagnostics = this.convertValues(source["diagnostics"], DiagnosticsSummary);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace main {
	
	export class MCPStatus {
	    running: boolean;
	    endpoint: string;
	    port: number;
	    allow_writes: boolean;
	    cli_path: string;
	    tool_count: number;
	    last_error: string;
	
	    static createFrom(source: any = {}) {
	        return new MCPStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.running = source["running"];
	        this.endpoint = source["endpoint"];
	        this.port = source["port"];
	        this.allow_writes = source["allow_writes"];
	        this.cli_path = source["cli_path"];
	        this.tool_count = source["tool_count"];
	        this.last_error = source["last_error"];
	    }
	}
	export class PlatformUpdateInfo {
	    filename: string;
	    checksum: string;
	
	    static createFrom(source: any = {}) {
	        return new PlatformUpdateInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.checksum = source["checksum"];
	    }
	}
	export class ShareLinksResult {
	    web: string;
	    uri: string;
	    count?: number;
	    skipped_count?: number;
	
	    static createFrom(source: any = {}) {
	        return new ShareLinksResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.web = source["web"];
	        this.uri = source["uri"];
	        this.count = source["count"];
	        this.skipped_count = source["skipped_count"];
	    }
	}
	export class UpdateInfo {
	    version: string;
	    release_date: string;
	    release_notes: string;
	    platforms: Record<string, PlatformUpdateInfo>;
	
	    static createFrom(source: any = {}) {
	        return new UpdateInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.version = source["version"];
	        this.release_date = source["release_date"];
	        this.release_notes = source["release_notes"];
	        this.platforms = this.convertValues(source["platforms"], PlatformUpdateInfo, true);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace manager {
	
	export class AddonTagUpdateResult {
	    addon_folder: string;
	    tags: string[];
	    source_tags?: string[];
	    affected_profiles?: string[];
	    synced_profiles?: string[];
	
	    static createFrom(source: any = {}) {
	        return new AddonTagUpdateResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon_folder = source["addon_folder"];
	        this.tags = source["tags"];
	        this.source_tags = source["source_tags"];
	        this.affected_profiles = source["affected_profiles"];
	        this.synced_profiles = source["synced_profiles"];
	    }
	}
	export class DependencyResolution {
	    results: esoui.APIAddon[];
	    best_match_id: string;
	
	    static createFrom(source: any = {}) {
	        return new DependencyResolution(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.results = this.convertValues(source["results"], esoui.APIAddon);
	        this.best_match_id = source["best_match_id"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class MatchScore {
	    addon: esoui.APIAddon;
	    ratio: number;
	
	    static createFrom(source: any = {}) {
	        return new MatchScore(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon = this.convertValues(source["addon"], esoui.APIAddon);
	        this.ratio = source["ratio"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class UnmanagedMatchTask {
	    folderName: string;
	    title: string;
	    author: string;
	    version: string;
	    description: string;
	    matches: MatchScore[];
	    isMissingDependency?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new UnmanagedMatchTask(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.folderName = source["folderName"];
	        this.title = source["title"];
	        this.author = source["author"];
	        this.version = source["version"];
	        this.description = source["description"];
	        this.matches = this.convertValues(source["matches"], MatchScore);
	        this.isMissingDependency = source["isMissingDependency"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace privacy {
	
	export class ServiceDefinition {
	    id: string;
	    config_key: string;
	    category: string;
	    default_bool: boolean;
	    endpoints: string[];
	    title_key: string;
	    desc_key: string;
	
	    static createFrom(source: any = {}) {
	        return new ServiceDefinition(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.config_key = source["config_key"];
	        this.category = source["category"];
	        this.default_bool = source["default_bool"];
	        this.endpoints = source["endpoints"];
	        this.title_key = source["title_key"];
	        this.desc_key = source["desc_key"];
	    }
	}

}

export namespace profile {
	
	export class AddonTagRule {
	    id?: string;
	    tags: string[];
	    match_mode?: string;
	    action: string;
	
	    static createFrom(source: any = {}) {
	        return new AddonTagRule(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.tags = source["tags"];
	        this.match_mode = source["match_mode"];
	        this.action = source["action"];
	    }
	}
	export class EffectiveCharacterLink {
	    character_key: string;
	    profile_id: string;
	    profile_name?: string;
	    source: string;
	    matched_tags?: string[];
	    conflicting_profiles?: string[];
	
	    static createFrom(source: any = {}) {
	        return new EffectiveCharacterLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.character_key = source["character_key"];
	        this.profile_id = source["profile_id"];
	        this.profile_name = source["profile_name"];
	        this.source = source["source"];
	        this.matched_tags = source["matched_tags"];
	        this.conflicting_profiles = source["conflicting_profiles"];
	    }
	}
	export class Profile {
	    id: string;
	    name: string;
	    // Go type: time
	    created_at: any;
	    source_scope?: string;
	    parent_id?: string;
	    linked_characters?: string[];
	    auto_linked_characters?: string[];
	    auto_link_tags?: string[];
	    auto_link_match_mode?: string;
	    addon_tag_rules?: AddonTagRule[];
	
	    static createFrom(source: any = {}) {
	        return new Profile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.created_at = this.convertValues(source["created_at"], null);
	        this.source_scope = source["source_scope"];
	        this.parent_id = source["parent_id"];
	        this.linked_characters = source["linked_characters"];
	        this.auto_linked_characters = source["auto_linked_characters"];
	        this.auto_link_tags = source["auto_link_tags"];
	        this.auto_link_match_mode = source["auto_link_match_mode"];
	        this.addon_tag_rules = this.convertValues(source["addon_tag_rules"], AddonTagRule);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ProfileAddonDetail {
	    addon_dir: string;
	    enabled: boolean;
	    inherited: boolean;
	    overridden: boolean;
	    tag_rule_controlled?: boolean;
	    matched_rule_action?: string;
	    matched_rule_tags?: string[];
	
	    static createFrom(source: any = {}) {
	        return new ProfileAddonDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon_dir = source["addon_dir"];
	        this.enabled = source["enabled"];
	        this.inherited = source["inherited"];
	        this.overridden = source["overridden"];
	        this.tag_rule_controlled = source["tag_rule_controlled"];
	        this.matched_rule_action = source["matched_rule_action"];
	        this.matched_rule_tags = source["matched_rule_tags"];
	    }
	}

}

export namespace share {
	
	export class SharePayload {
	    kind: string;
	    addon_id?: string;
	    addon_ids?: string[];
	
	    static createFrom(source: any = {}) {
	        return new SharePayload(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.addon_id = source["addon_id"];
	        this.addon_ids = source["addon_ids"];
	    }
	}

}

export namespace social {
	
	export class FriendRequest {
	    user_id: string;
	    handle: string;
	    display_name: string;
	    created_at: number;
	
	    static createFrom(source: any = {}) {
	        return new FriendRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.user_id = source["user_id"];
	        this.handle = source["handle"];
	        this.display_name = source["display_name"];
	        this.created_at = source["created_at"];
	    }
	}
	export class UserSearchResult {
	    id: string;
	    handle: string;
	    display_name: string;
	    privacy_mode: string;
	    discoverability_mode?: string;
	    sharing_mode?: string;
	    is_friend: boolean;
	
	    static createFrom(source: any = {}) {
	        return new UserSearchResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.handle = source["handle"];
	        this.display_name = source["display_name"];
	        this.privacy_mode = source["privacy_mode"];
	        this.discoverability_mode = source["discoverability_mode"];
	        this.sharing_mode = source["sharing_mode"];
	        this.is_friend = source["is_friend"];
	    }
	}
	export class FriendsOverview {
	    friends: UserSearchResult[];
	    incoming_requests: FriendRequest[];
	    outgoing_requests: FriendRequest[];
	    blocked_users: UserSearchResult[];
	
	    static createFrom(source: any = {}) {
	        return new FriendsOverview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.friends = this.convertValues(source["friends"], UserSearchResult);
	        this.incoming_requests = this.convertValues(source["incoming_requests"], FriendRequest);
	        this.outgoing_requests = this.convertValues(source["outgoing_requests"], FriendRequest);
	        this.blocked_users = this.convertValues(source["blocked_users"], UserSearchResult);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class SocialNotification {
	    id: string;
	    sender_id: string;
	    sender_handle: string;
	    sender_display_name: string;
	    recipient_id: string;
	    kind: string;
	    addon_id?: string;
	    addon_ids?: string[];
	    message?: string;
	    status: string;
	    created_at: number;
	    expires_at: number;
	
	    static createFrom(source: any = {}) {
	        return new SocialNotification(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.sender_id = source["sender_id"];
	        this.sender_handle = source["sender_handle"];
	        this.sender_display_name = source["sender_display_name"];
	        this.recipient_id = source["recipient_id"];
	        this.kind = source["kind"];
	        this.addon_id = source["addon_id"];
	        this.addon_ids = source["addon_ids"];
	        this.message = source["message"];
	        this.status = source["status"];
	        this.created_at = source["created_at"];
	        this.expires_at = source["expires_at"];
	    }
	}
	export class UserProfile {
	    id: string;
	    handle: string;
	    display_name: string;
	    email?: string;
	    email_verified: boolean;
	    privacy_mode: string;
	    discoverability_mode?: string;
	    sharing_mode?: string;
	    created_at: number;
	    updated_at: number;
	
	    static createFrom(source: any = {}) {
	        return new UserProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.handle = source["handle"];
	        this.display_name = source["display_name"];
	        this.email = source["email"];
	        this.email_verified = source["email_verified"];
	        this.privacy_mode = source["privacy_mode"];
	        this.discoverability_mode = source["discoverability_mode"];
	        this.sharing_mode = source["sharing_mode"];
	        this.created_at = source["created_at"];
	        this.updated_at = source["updated_at"];
	    }
	}

}

export namespace store {
	
	export class AccountLinkedProvider {
	    provider: string;
	    account_id: string;
	    scopes?: string[];
	    linked_at?: string;
	    has_drive_scope?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new AccountLinkedProvider(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.provider = source["provider"];
	        this.account_id = source["account_id"];
	        this.scopes = source["scopes"];
	        this.linked_at = source["linked_at"];
	        this.has_drive_scope = source["has_drive_scope"];
	    }
	}
	export class WidgetInstanceConfig {
	    id: string;
	    visible: boolean;
	    order: number;
	    size?: string;
	    settings?: Record<string, any>;
	
	    static createFrom(source: any = {}) {
	        return new WidgetInstanceConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.visible = source["visible"];
	        this.order = source["order"];
	        this.size = source["size"];
	        this.settings = source["settings"];
	    }
	}
	export class WidgetSurfaceLayout {
	    widgets: WidgetInstanceConfig[];
	
	    static createFrom(source: any = {}) {
	        return new WidgetSurfaceLayout(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.widgets = source["widgets"] || [];
	    }
	}
	export class AzureStorageConfig {
	    account_name: string;
	    container: string;
	    auth_mode: string;
	    connection_string?: string;
	    account_key?: string;
	    sas_token?: string;
	    endpoint?: string;
	
	    static createFrom(source: any = {}) {
	        return new AzureStorageConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.account_name = source["account_name"];
	        this.container = source["container"];
	        this.auth_mode = source["auth_mode"];
	        this.connection_string = source["connection_string"];
	        this.account_key = source["account_key"];
	        this.sas_token = source["sas_token"];
	        this.endpoint = source["endpoint"];
	    }
	}
	export class CloudDestination {
	    id: string;
	    name: string;
	    provider: string;
	    enabled: boolean;
	    sync_enabled: boolean;
	    prefix?: string;
	    s3_config?: S3Config;
	    azure_config?: AzureStorageConfig;
	    oauth_token?: string;
	    client_id?: string;
	    use_account?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new CloudDestination(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.provider = source["provider"];
	        this.enabled = source["enabled"];
	        this.sync_enabled = source["sync_enabled"];
	        this.prefix = source["prefix"];
	        this.s3_config = this.convertValues(source["s3_config"], S3Config);
	        this.azure_config = this.convertValues(source["azure_config"], AzureStorageConfig);
	        this.oauth_token = source["oauth_token"];
	        this.client_id = source["client_id"];
	        this.use_account = source["use_account"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class S3Config {
	    endpoint: string;
	    region: string;
	    bucket: string;
	    access_key: string;
	    secret_key: string;
	
	    static createFrom(source: any = {}) {
	        return new S3Config(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.endpoint = source["endpoint"];
	        this.region = source["region"];
	        this.bucket = source["bucket"];
	        this.access_key = source["access_key"];
	        this.secret_key = source["secret_key"];
	    }
	}
	export class Context {
	    name: string;
	    addon_path: string;
	    saved_variables_path: string;
	
	    static createFrom(source: any = {}) {
	        return new Context(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.addon_path = source["addon_path"];
	        this.saved_variables_path = source["saved_variables_path"];
	    }
	}
	export class Config {
	    addon_path: string;
	    saved_variables_path: string;
	    contexts: Record<string, Context>;
	    default_context: string;
	    backup_path: string;
	    cloud_provider: string;
	    cloud_backup_prefix: string;
	    s3_config: S3Config;
	    azure_config?: AzureStorageConfig;
	    onedrive_token?: string;
	    dropbox_token?: string;
	    cloud_destinations?: CloudDestination[];
	    gdrive_token: string;
	    active_backend: string;
	    api_keys: Record<string, string>;
	    version: string;
	    setup_complete: boolean;
	    ignored_app_version: string;
	    update_check_prompted: boolean;
	    auto_check_updates: boolean;
	    auto_check_addon_updates: boolean;
	    share_shortener_enabled: boolean;
	    load_remote_media: boolean;
	    last_update_check: string;
	    theme: string;
	    locale: string;
	    queue_concurrent_downloads: number;
	    queue_concurrent_update_checks: number;
	    queue_concurrent_auto_links: number;
	    queue_update_check_delay_ms: number;
	    window_width?: number;
	    window_height?: number;
	    window_pos_x?: number;
	    window_pos_y?: number;
	    window_maximized?: boolean;
	    catalog_cache_ttl: number;
	    enable_notifications: boolean;
	    followed_authors: domain.FollowedAuthor[];
	    author_links: domain.AuthorLink[];
	    last_seen_app_version: string;
	    suppressed_prompts: Record<string, boolean>;
	    acknowledged_privacy_services: Record<string, boolean>;
	    default_start_page?: string;
	    dashboard_cards?: string[];
	    has_seen_dashboard: boolean;
	    weekly_vendors_enabled: boolean;
	    advisor_data_export: boolean;
	    vendor_watchlist?: domain.VendorWatchItem[];
	    manual_owned_items?: string[];
	    notified_vendor_rotations?: Record<string, string>;
	    social_enabled: boolean;
	    social_user_id?: string;
	    social_handle?: string;
	    social_display_name?: string;
	    social_email?: string;
	    social_email_verified: boolean;
	    social_token?: string;
	    social_privacy_mode?: string;
	    social_discoverability?: string;
	    social_sharing_privacy?: string;
	    social_profile_reset_notice?: boolean;
	    custom_accounts?: domain.AccountScope[];
	    hidden_scopes?: string[];
	    profile_links?: Record<string, string>;
	    completed_onboarding?: Record<string, string>;
	    widget_layouts?: Record<string, WidgetSurfaceLayout>;
	    mcp_http_enabled: boolean;
	    mcp_http_port: number;
	    mcp_http_token?: string;
	    mcp_allow_writes: boolean;
	    characters_auto_portrait: boolean;
	    hidden_mount_pet_characters?: string[];
	    character_tags?: Record<string, domain.CharacterTags>;
	    addon_tags?: Record<string, Array<string>>;
	    character_auto_switch: domain.CharacterAutoSwitchConfig;
	    feedback_enabled: boolean;
	    feedback_metadata_mode?: string;
	    mundus_account_enabled: boolean;
	    account_user_id?: string;
	    account_auth_user_id?: string;
	    account_handle?: string;
	    account_display_name?: string;
	    account_email?: string;
	    account_email_verified?: boolean;
	    account_session_token?: string;
	    account_linked_providers?: AccountLinkedProvider[];
	    cloud_backups_enabled: boolean;
	    auto_sync_enabled?: boolean;
	    sync_retention_count?: number;
	    sync_device_id?: string;
	    sync_device_name?: string;
	    last_synced_revision?: Record<string, number>;
	    last_synced_hash?: Record<string, string>;
	    last_synced_at?: Record<string, string>;
	    backup_include_saved_variables?: boolean;
	    backup_include_addon_list?: boolean;
	    backup_include_profiles?: boolean;
	    backup_include_preferences?: boolean;
	    backup_include_social_identity: boolean;
	    backup_encryption_enabled: boolean;
	    backup_vault_key?: string;
	    backup_envelope_header?: string;
	
	    static createFrom(source: any = {}) {
	        return new Config(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.addon_path = source["addon_path"];
	        this.saved_variables_path = source["saved_variables_path"];
	        this.contexts = this.convertValues(source["contexts"], Context, true);
	        this.default_context = source["default_context"];
	        this.backup_path = source["backup_path"];
	        this.cloud_provider = source["cloud_provider"];
	        this.cloud_backup_prefix = source["cloud_backup_prefix"];
	        this.s3_config = this.convertValues(source["s3_config"], S3Config);
	        this.azure_config = this.convertValues(source["azure_config"], AzureStorageConfig);
	        this.onedrive_token = source["onedrive_token"];
	        this.dropbox_token = source["dropbox_token"];
	        this.cloud_destinations = this.convertValues(source["cloud_destinations"], CloudDestination);
	        this.gdrive_token = source["gdrive_token"];
	        this.active_backend = source["active_backend"];
	        this.api_keys = source["api_keys"];
	        this.version = source["version"];
	        this.setup_complete = source["setup_complete"];
	        this.ignored_app_version = source["ignored_app_version"];
	        this.update_check_prompted = source["update_check_prompted"];
	        this.auto_check_updates = source["auto_check_updates"];
	        this.auto_check_addon_updates = source["auto_check_addon_updates"];
	        this.share_shortener_enabled = source["share_shortener_enabled"];
	        this.load_remote_media = source["load_remote_media"];
	        this.last_update_check = source["last_update_check"];
	        this.theme = source["theme"];
	        this.locale = source["locale"];
	        this.queue_concurrent_downloads = source["queue_concurrent_downloads"];
	        this.queue_concurrent_update_checks = source["queue_concurrent_update_checks"];
	        this.queue_concurrent_auto_links = source["queue_concurrent_auto_links"];
	        this.queue_update_check_delay_ms = source["queue_update_check_delay_ms"];
	        this.window_width = source["window_width"];
	        this.window_height = source["window_height"];
	        this.window_pos_x = source["window_pos_x"];
	        this.window_pos_y = source["window_pos_y"];
	        this.window_maximized = source["window_maximized"];
	        this.catalog_cache_ttl = source["catalog_cache_ttl"];
	        this.enable_notifications = source["enable_notifications"];
	        this.followed_authors = this.convertValues(source["followed_authors"], domain.FollowedAuthor);
	        this.author_links = this.convertValues(source["author_links"], domain.AuthorLink);
	        this.last_seen_app_version = source["last_seen_app_version"];
	        this.suppressed_prompts = source["suppressed_prompts"];
	        this.acknowledged_privacy_services = source["acknowledged_privacy_services"];
	        this.default_start_page = source["default_start_page"];
	        this.dashboard_cards = source["dashboard_cards"];
	        this.has_seen_dashboard = source["has_seen_dashboard"];
	        this.weekly_vendors_enabled = source["weekly_vendors_enabled"];
	        this.advisor_data_export = source["advisor_data_export"];
	        this.vendor_watchlist = this.convertValues(source["vendor_watchlist"], domain.VendorWatchItem);
	        this.manual_owned_items = source["manual_owned_items"];
	        this.notified_vendor_rotations = source["notified_vendor_rotations"];
	        this.social_enabled = source["social_enabled"];
	        this.social_user_id = source["social_user_id"];
	        this.social_handle = source["social_handle"];
	        this.social_display_name = source["social_display_name"];
	        this.social_email = source["social_email"];
	        this.social_email_verified = source["social_email_verified"];
	        this.social_token = source["social_token"];
	        this.social_privacy_mode = source["social_privacy_mode"];
	        this.social_discoverability = source["social_discoverability"];
	        this.social_sharing_privacy = source["social_sharing_privacy"];
	        this.social_profile_reset_notice = source["social_profile_reset_notice"];
	        this.custom_accounts = this.convertValues(source["custom_accounts"], domain.AccountScope);
	        this.hidden_scopes = source["hidden_scopes"];
	        this.profile_links = source["profile_links"];
	        this.completed_onboarding = source["completed_onboarding"];
	        this.widget_layouts = this.convertValues(source["widget_layouts"], WidgetSurfaceLayout, true);
	        this.mcp_http_enabled = source["mcp_http_enabled"];
	        this.mcp_http_port = source["mcp_http_port"];
	        this.mcp_http_token = source["mcp_http_token"];
	        this.mcp_allow_writes = source["mcp_allow_writes"];
	        this.characters_auto_portrait = source["characters_auto_portrait"];
	        this.hidden_mount_pet_characters = source["hidden_mount_pet_characters"];
	        this.character_tags = this.convertValues(source["character_tags"], domain.CharacterTags, true);
	        this.addon_tags = source["addon_tags"];
	        this.character_auto_switch = this.convertValues(source["character_auto_switch"], domain.CharacterAutoSwitchConfig);
	        this.feedback_enabled = source["feedback_enabled"];
	        this.feedback_metadata_mode = source["feedback_metadata_mode"];
	        this.mundus_account_enabled = source["mundus_account_enabled"];
	        this.account_user_id = source["account_user_id"];
	        this.account_auth_user_id = source["account_auth_user_id"];
	        this.account_handle = source["account_handle"];
	        this.account_display_name = source["account_display_name"];
	        this.account_email = source["account_email"];
	        this.account_email_verified = source["account_email_verified"];
	        this.account_session_token = source["account_session_token"];
	        this.account_linked_providers = this.convertValues(source["account_linked_providers"], AccountLinkedProvider);
	        this.cloud_backups_enabled = source["cloud_backups_enabled"];
	        this.auto_sync_enabled = source["auto_sync_enabled"];
	        this.sync_retention_count = source["sync_retention_count"];
	        this.sync_device_id = source["sync_device_id"];
	        this.sync_device_name = source["sync_device_name"];
	        this.last_synced_revision = source["last_synced_revision"];
	        this.last_synced_hash = source["last_synced_hash"];
	        this.last_synced_at = source["last_synced_at"];
	        this.backup_include_saved_variables = source["backup_include_saved_variables"];
	        this.backup_include_addon_list = source["backup_include_addon_list"];
	        this.backup_include_profiles = source["backup_include_profiles"];
	        this.backup_include_preferences = source["backup_include_preferences"];
	        this.backup_include_social_identity = source["backup_include_social_identity"];
	        this.backup_encryption_enabled = source["backup_encryption_enabled"];
	        this.backup_vault_key = source["backup_vault_key"];
	        this.backup_envelope_header = source["backup_envelope_header"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	

}

export namespace vendors {
	
	export class VendorViewItem {
	    id: string;
	    name: string;
	    category: string;
	    set_name?: string;
	    slot?: string;
	    bind_type?: string;
	    quality?: string;
	    prices: esovendors.Price[];
	    icon_url?: string;
	    item_url?: string;
	    notes?: string;
	    description?: string;
	    bonuses?: string[];
	    dimensions?: string;
	    source_info?: string;
	    armor_type?: string;
	    is_new_to_vendor?: boolean;
	    total_appearances?: number;
	    last_seen_at?: string;
	    is_new_in_eso?: boolean;
	    release_patch?: string;
	    is_watched: boolean;
	    watch_pattern?: string;
	    ownership?: esovendors.OwnershipStatus;
	
	    static createFrom(source: any = {}) {
	        return new VendorViewItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.category = source["category"];
	        this.set_name = source["set_name"];
	        this.slot = source["slot"];
	        this.bind_type = source["bind_type"];
	        this.quality = source["quality"];
	        this.prices = this.convertValues(source["prices"], esovendors.Price);
	        this.icon_url = source["icon_url"];
	        this.item_url = source["item_url"];
	        this.notes = source["notes"];
	        this.description = source["description"];
	        this.bonuses = source["bonuses"];
	        this.dimensions = source["dimensions"];
	        this.source_info = source["source_info"];
	        this.armor_type = source["armor_type"];
	        this.is_new_to_vendor = source["is_new_to_vendor"];
	        this.total_appearances = source["total_appearances"];
	        this.last_seen_at = source["last_seen_at"];
	        this.is_new_in_eso = source["is_new_in_eso"];
	        this.release_patch = source["release_patch"];
	        this.is_watched = source["is_watched"];
	        this.watch_pattern = source["watch_pattern"];
	        this.ownership = this.convertValues(source["ownership"], esovendors.OwnershipStatus);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class VendorViewRotation {
	    vendor_id: string;
	    rotation_id: string;
	    // Go type: time
	    start_time: any;
	    // Go type: time
	    end_time: any;
	    items: VendorViewItem[];
	    source_url?: string;
	    // Go type: time
	    updated_at: any;
	
	    static createFrom(source: any = {}) {
	        return new VendorViewRotation(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.vendor_id = source["vendor_id"];
	        this.rotation_id = source["rotation_id"];
	        this.start_time = this.convertValues(source["start_time"], null);
	        this.end_time = this.convertValues(source["end_time"], null);
	        this.items = this.convertValues(source["items"], VendorViewItem);
	        this.source_url = source["source_url"];
	        this.updated_at = this.convertValues(source["updated_at"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class VendorCardData {
	    metadata: esovendors.VendorMetadata;
	    status: esovendors.VendorScheduleStatus;
	    rotation?: VendorViewRotation;
	
	    static createFrom(source: any = {}) {
	        return new VendorCardData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.metadata = this.convertValues(source["metadata"], esovendors.VendorMetadata);
	        this.status = this.convertValues(source["status"], esovendors.VendorScheduleStatus);
	        this.rotation = this.convertValues(source["rotation"], VendorViewRotation);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class WeeklyVendorsResponse {
	    vendors: VendorCardData[];
	    watchlist: domain.VendorWatchItem[];
	    watchlist_match_count: number;
	    // Go type: time
	    cached_at: any;
	
	    static createFrom(source: any = {}) {
	        return new WeeklyVendorsResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.vendors = this.convertValues(source["vendors"], VendorCardData);
	        this.watchlist = this.convertValues(source["watchlist"], domain.VendorWatchItem);
	        this.watchlist_match_count = source["watchlist_match_count"];
	        this.cached_at = this.convertValues(source["cached_at"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

