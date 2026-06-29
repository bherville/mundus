MundusProfiler = MundusProfiler or {}
MundusProfiler.LoadTimes = {}
MundusProfiler.LastTick = GetGameTimeMilliseconds()

function MundusProfiler.OnAddOnLoaded(event, addonName)
    local now = GetGameTimeMilliseconds()
    local delta = now - MundusProfiler.LastTick
    
    -- Record the time taken to reach this addon from the previous tick
    MundusProfiler.LoadTimes[addonName] = delta
    
    MundusProfiler.LastTick = now

    if addonName == "!MundusProfiler" then
        -- Initialize SavedVars
        MundusProfiler_SavedVars = MundusProfiler_SavedVars or {}
    end
end

EVENT_MANAGER:RegisterForEvent("!MundusProfiler", EVENT_ADD_ON_LOADED, MundusProfiler.OnAddOnLoaded)

function MundusProfiler.OnPlayerActivated()
    -- Game fully loaded. Save the results.
    if MundusProfiler_SavedVars then
        MundusProfiler_SavedVars["LastLoadTimes"] = MundusProfiler.LoadTimes
    end
    -- We unregister to avoid doing this every time they zone, we only want the initial UI load.
    EVENT_MANAGER:UnregisterForEvent("!MundusProfiler", EVENT_PLAYER_ACTIVATED)

    -- Register slash commands
    SLASH_COMMANDS["/mundus"] = MundusProfiler.ToggleUI
    SLASH_COMMANDS["/profiler"] = MundusProfiler.ToggleUI
    SLASH_COMMANDS["/mp"] = MundusProfiler.ToggleUI

    MundusProfiler.InitializeSettings()
end

EVENT_MANAGER:RegisterForEvent("!MundusProfiler", EVENT_PLAYER_ACTIVATED, MundusProfiler.OnPlayerActivated)

--------------------------------------------------------------------------------
-- UI Logic
--------------------------------------------------------------------------------

MundusProfiler.UI = {
    totalTime = 0,
    maxTime = 0,
    data = {},
    filteredData = {},
    rows = {},
    sortKey = "time",
    sortOrder = "desc",
    searchText = "",
    ROW_HEIGHT = 30,
    MAX_ROWS = 14,
}

function MundusProfiler.ToggleUI()
    if not MundusProfilerUI then return end
    local isHidden = MundusProfilerUI:IsHidden()
    MundusProfilerUI:SetHidden(not isHidden)
    
    if isHidden then
        MundusProfiler.RefreshData()
        MundusProfiler.BuildList()
    end
end

function MundusProfiler.RefreshData()
    MundusProfiler.UI.data = {}
    MundusProfiler.UI.totalTime = 0
    MundusProfiler.UI.maxTime = 0

    for name, time in pairs(MundusProfiler.LoadTimes) do
        table.insert(MundusProfiler.UI.data, {name = name, time = time})
        MundusProfiler.UI.totalTime = MundusProfiler.UI.totalTime + time
        if time > MundusProfiler.UI.maxTime then
            MundusProfiler.UI.maxTime = time
        end
    end

    if MundusProfilerUI then
        MundusProfilerUITotalTime:SetText(string.format("Total Load Time: %dms", MundusProfiler.UI.totalTime))
    end
end

function MundusProfiler.OnSearchTextChanged(text)
    MundusProfiler.UI.searchText = string.lower(text or "")
    MundusProfiler.BuildList()
end

function MundusProfiler.OnSortClicked(key)
    if MundusProfiler.UI.sortKey == key then
        MundusProfiler.UI.sortOrder = MundusProfiler.UI.sortOrder == "asc" and "desc" or "asc"
    else
        MundusProfiler.UI.sortKey = key
        MundusProfiler.UI.sortOrder = "asc"
        if key == "time" then
            MundusProfiler.UI.sortOrder = "desc" -- Default to highest time first
        end
    end
    MundusProfiler.BuildList()
end

function MundusProfiler.OnResize()
    MundusProfiler.BuildList()
end

function MundusProfiler.BuildList()
    -- Recalculate MAX_ROWS based on container height
    local listContainer = MundusProfilerUIListContainer
    if listContainer then
        local listHeight = listContainer:GetHeight()
        if listHeight > 0 then
            MundusProfiler.UI.MAX_ROWS = math.floor(listHeight / MundusProfiler.UI.ROW_HEIGHT)
        end
    end

    -- Filter
    MundusProfiler.UI.filteredData = {}
    for _, item in ipairs(MundusProfiler.UI.data) do
        if MundusProfiler.UI.searchText == "" or string.find(string.lower(item.name), MundusProfiler.UI.searchText, 1, true) then
            table.insert(MundusProfiler.UI.filteredData, item)
        end
    end

    -- Sort
    table.sort(MundusProfiler.UI.filteredData, function(a, b)
        if MundusProfiler.UI.sortKey == "time" then
            if MundusProfiler.UI.sortOrder == "asc" then
                return a.time < b.time
            else
                return a.time > b.time
            end
        else
            if MundusProfiler.UI.sortOrder == "asc" then
                return string.lower(a.name) < string.lower(b.name)
            else
                return string.lower(a.name) > string.lower(b.name)
            end
        end
    end)

    -- Setup Scrollbar
    local numItems = #MundusProfiler.UI.filteredData
    local maxOffset = math.max(0, numItems - MundusProfiler.UI.MAX_ROWS)
    MundusProfilerUIScrollbar:SetMinMax(0, maxOffset)
    MundusProfilerUIScrollbar:SetValueStep(1)
    MundusProfilerUIScrollbar:SetHidden(maxOffset == 0)
    
    -- Keep the scrollbar value within limits
    local currentVal = MundusProfilerUIScrollbar:GetValue()
    if currentVal > maxOffset then
        MundusProfilerUIScrollbar:SetValue(maxOffset)
        currentVal = maxOffset
    end

    MundusProfiler.UpdateRows(currentVal)
end

function MundusProfiler.OnRowMouseEnter(control)
    control:GetNamedChild("BG"):SetCenterColor(1, 1, 1, 1)
    control:GetNamedChild("BG"):SetAlpha(0.15)
end

function MundusProfiler.OnRowMouseExit(control)
    local dataIndex = control:GetId()
    if dataIndex % 2 == 0 then
        control:GetNamedChild("BG"):SetCenterColor(0, 0, 0, 1)
        control:GetNamedChild("BG"):SetAlpha(0.3)
    else
        control:GetNamedChild("BG"):SetAlpha(0)
    end
end

function MundusProfiler.UpdateRows(offset)
    local listContainer = MundusProfilerUIListContainer
    if not listContainer then return end

    local maxTime = MundusProfiler.UI.maxTime
    if maxTime <= 0 then maxTime = 1 end

    local totalRowsToProcess = math.max(MundusProfiler.UI.MAX_ROWS, #MundusProfiler.UI.rows)
    for i = 1, totalRowsToProcess do
        local row = MundusProfiler.UI.rows[i]
        
        if i > MundusProfiler.UI.MAX_ROWS then
            if row then row:SetHidden(true) end
        else
            if not row then
                row = WINDOW_MANAGER:CreateControlFromVirtual("MundusProfilerRow", listContainer, "MundusProfilerRowTemplate", i)
                row:SetAnchor(TOPLEFT, listContainer, TOPLEFT, 0, (i - 1) * MundusProfiler.UI.ROW_HEIGHT)
                row:SetAnchor(TOPRIGHT, listContainer, TOPRIGHT, 0, (i - 1) * MundusProfiler.UI.ROW_HEIGHT)
                MundusProfiler.UI.rows[i] = row
            end

            local dataIndex = i + math.floor(offset)
            local item = MundusProfiler.UI.filteredData[dataIndex]

            -- Update zebra-striping based on current position
            if i % 2 == 0 then
                row:GetNamedChild("BG"):SetCenterColor(0, 0, 0, 1)
                row:GetNamedChild("BG"):SetAlpha(0.3)
            else
                row:GetNamedChild("BG"):SetAlpha(0)
            end

            if item then
                row:SetHidden(false)
                row:GetNamedChild("Name"):SetText(item.name)
                row:GetNamedChild("Time"):SetText(string.format("%dms", item.time))
                
                local bar = row:GetNamedChild("Bar")
                local barTrack = row:GetNamedChild("BarTrack")
                local rowWidth = row:GetWidth()
                if rowWidth == 0 then rowWidth = 520 end
                local maxBarWidth = math.max(50, rowWidth - 370)
                
                barTrack:SetDimensions(maxBarWidth, 20)
                
                local barWidth = math.max(1, (item.time / maxTime) * maxBarWidth)
                bar:SetDimensions(barWidth, 20)
            else
                row:SetHidden(true)
            end
        end
    end
end

function MundusProfiler.OnScroll(value)
    MundusProfiler.UpdateRows(value)
end

function MundusProfiler.InitializeSettings()
    if not LibAddonMenu2 then return end

    local panelData = {
        type = "panel",
        name = "Mundus Profiler",
        displayName = "Mundus Profiler",
        author = "Bherville",
        version = "1.1.0",
        slashCommand = "/mp_settings",
        registerForRefresh = true,
        registerForDefaults = true,
    }

    local optionsData = {
        {
            type = "description",
            text = "Mundus Profiler tracks the load times of your addons during game startup.",
        },
        {
            type = "button",
            name = "Open Profiler Window",
            tooltip = "Toggles the main Mundus Profiler UI.",
            func = function() MundusProfiler.ToggleUI() end,
        },
        {
            type = "description",
            text = "You can also open the window by typing /mundus, /profiler, or /mp in chat.",
        }
    }

    LibAddonMenu2:RegisterAddonPanel("MundusProfiler_Settings", panelData)
    LibAddonMenu2:RegisterOptionControls("MundusProfiler_Settings", optionsData)
end
