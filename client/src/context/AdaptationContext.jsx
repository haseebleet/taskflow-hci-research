import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

export const DEFAULT_PROFILES = {
  static: {
    profile: 'static',
    label: 'Static Baseline',
    layoutDensity: 'standard',
    columns: 2,
    taskCreationMode: 'modal',
    toolbarStyle: 'standard',
    showTooltips: false,
    showGuidanceBanners: false,
    showBulkOperations: false,
    showAdvancedFilters: true,
    showQuickFilterChips: false,
    enableKeyboardShortcuts: false,
    showShortcutHints: false,
    largeButtons: false,
  },
  novice: {
    profile: 'novice',
    label: 'Adaptive — Novice',
    layoutDensity: 'spacious',
    columns: 1,
    taskCreationMode: 'guided',
    toolbarStyle: 'labeled_large',
    showTooltips: true,
    showGuidanceBanners: true,
    showBulkOperations: false,
    showAdvancedFilters: false,
    showQuickFilterChips: false,
    enableKeyboardShortcuts: false,
    showShortcutHints: false,
    largeButtons: true,
  },
  intermediate: {
    profile: 'intermediate',
    label: 'Adaptive — Intermediate',
    layoutDensity: 'balanced',
    columns: 2,
    taskCreationMode: 'modal',
    toolbarStyle: 'standard',
    showTooltips: true,
    showGuidanceBanners: false,
    showBulkOperations: true,
    showAdvancedFilters: true,
    showQuickFilterChips: true,
    enableKeyboardShortcuts: true,
    showShortcutHints: false,
    largeButtons: false,
  },
  expert: {
    profile: 'expert',
    label: 'Adaptive — Expert',
    layoutDensity: 'compact',
    columns: 1,
    taskCreationMode: 'quick_inline',
    toolbarStyle: 'compact_advanced',
    showTooltips: false,
    showGuidanceBanners: false,
    showBulkOperations: true,
    showAdvancedFilters: true,
    showQuickFilterChips: true,
    enableKeyboardShortcuts: true,
    showShortcutHints: true,
    largeButtons: false,
  },
};

const AdaptationContext = createContext(null);

export function AdaptationProvider({ children }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState(DEFAULT_PROFILES.static);
  const [classification, setClassification] = useState(null);
  const [mode, setMode] = useState('adaptive');
  const [loadingProfile, setLoadingProfile] = useState(false);

  const loadWorkspaceProfile = async () => {
    if (!user) {
      setProfile(DEFAULT_PROFILES.static);
      setClassification(null);
      return;
    }
    setLoadingProfile(true);
    try {
      const data = await apiFetch('/expertise/my-profile');
      setMode(data.mode);
      setProfile(data.profile || DEFAULT_PROFILES.static);
      setClassification(data.classification || null);
    } catch {
      setProfile(DEFAULT_PROFILES.static);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadWorkspaceProfile();
  }, [user?.id, user?.ui_mode_preference, user?.self_reported_expertise, user?.usage_frequency_rating]);

  return (
    <AdaptationContext.Provider
      value={{
        profile,
        classification,
        mode,
        loadingProfile,
        refreshProfile: loadWorkspaceProfile,
      }}
    >
      {children}
    </AdaptationContext.Provider>
  );
}

export function useAdaptation() {
  return useContext(AdaptationContext);
}
