import { create } from "zustand";
import { resolveHelpTopic, getDefaultTopicForView } from "../help/registry";

interface HelpState {
  isDrawerOpen: boolean;
  activeTopicId: string;
  activeArticleId: string;
  activeAnchor: string | null;
  searchQuery: string;
  history: string[];

  openHelpTopic: (topicId: string) => void;
  openHelpForView: (view?: string, subView?: string) => void;
  closeHelpDrawer: () => void;
  setSearchQuery: (query: string) => void;
  navigateArticle: (topicId: string) => void;
  goBack: () => void;
}

export const useHelpStore = create<HelpState>((set, get) => ({
  isDrawerOpen: false,
  activeTopicId: "getting-started#overview",
  activeArticleId: "getting-started",
  activeAnchor: "overview",
  searchQuery: "",
  history: [],

  openHelpTopic: (topicId: string) => {
    const resolved = resolveHelpTopic(topicId);
    if (!resolved) return;
    const current = get().activeTopicId;
    const nextHistory = current && current !== topicId ? [...get().history, current] : get().history;

    set({
      isDrawerOpen: true,
      activeTopicId: topicId,
      activeArticleId: resolved.article.id,
      activeAnchor: resolved.anchor,
      history: nextHistory,
    });
  },

  openHelpForView: (view?: string, subView?: string) => {
    const defaultTopic = getDefaultTopicForView(view, subView);
    get().openHelpTopic(defaultTopic);
  },

  closeHelpDrawer: () => {
    set({ isDrawerOpen: false });
  },

  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
  },

  navigateArticle: (topicId: string) => {
    const resolved = resolveHelpTopic(topicId);
    if (!resolved) return;
    const current = get().activeTopicId;
    const nextHistory = current && current !== topicId ? [...get().history, current] : get().history;

    set({
      activeTopicId: topicId,
      activeArticleId: resolved.article.id,
      activeAnchor: resolved.anchor,
      history: nextHistory,
    });
  },

  goBack: () => {
    const history = [...get().history];
    const prev = history.pop();
    if (!prev) return;
    const resolved = resolveHelpTopic(prev);
    if (!resolved) return;

    set({
      history,
      activeTopicId: prev,
      activeArticleId: resolved.article.id,
      activeAnchor: resolved.anchor,
    });
  },
}));
