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
    -- Wait, if they zone, they get a loading screen, but EVENT_ADD_ON_LOADED does not fire again.
    -- However, EVENT_PLAYER_ACTIVATED fires every time they zone. We should only capture the first one.
    EVENT_MANAGER:UnregisterForEvent("!MundusProfiler", EVENT_PLAYER_ACTIVATED)
end

EVENT_MANAGER:RegisterForEvent("!MundusProfiler", EVENT_PLAYER_ACTIVATED, MundusProfiler.OnPlayerActivated)
