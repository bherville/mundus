import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { PrivacyGate } from "./PrivacyGate";
import {
  extractPrivacyValues,
  buildPrivacyConfigPatch,
  isPrivacyServiceEnabled,
  PRIVACY_SERVICES,
} from "./registry";
import { useSettingsStore } from "../stores/settingsStore";

describe("Privacy Registry Helpers", () => {
  it("extracts all registered services and sub-controls with defaults when config is empty", () => {
    const values = extractPrivacyValues({});
    expect(values.share_shortener_enabled).toBe(true);
    expect(values.auto_check_updates).toBe(true);
    expect(values.auto_check_addon_updates).toBe(true);
    expect(values.load_remote_media).toBe(true);
    expect(values.social_enabled).toBe(true);
    expect(values.social_privacy_mode).toBe("public");
  });

  it("extracts values accurately from customized config", () => {
    const values = extractPrivacyValues({
      share_shortener_enabled: false,
      social_enabled: false,
      social_privacy_mode: "friends_only",
    });
    expect(values.share_shortener_enabled).toBe(false);
    expect(values.social_enabled).toBe(false);
    expect(values.social_privacy_mode).toBe("friends_only");
    expect(values.auto_check_updates).toBe(true);
  });

  it("builds config patch matching registered keys", () => {
    const patch = buildPrivacyConfigPatch({
      share_shortener_enabled: false,
      auto_check_updates: true,
      auto_check_addon_updates: false,
      load_remote_media: true,
      social_enabled: false,
      social_discoverability: "private",
      social_sharing_privacy: "friends_only",
    });

    expect(patch).toEqual({
      share_shortener_enabled: false,
      auto_check_updates: true,
      auto_check_addon_updates: false,
      load_remote_media: true,
      social_enabled: false,
      social_discoverability: "private",
      social_sharing_privacy: "friends_only",
    });
  });

  it("evaluates isPrivacyServiceEnabled correctly", () => {
    expect(
      isPrivacyServiceEnabled({ share_shortener_enabled: false }, "share_shortener"),
    ).toBe(false);
    expect(
      isPrivacyServiceEnabled({ share_shortener_enabled: true }, "share_shortener"),
    ).toBe(true);
    expect(isPrivacyServiceEnabled({}, "share_shortener")).toBe(true);
  });
});

describe("PrivacyGate", () => {
  beforeEach(() => {
    useSettingsStore.setState({
      config: {
        social_enabled: true,
        load_remote_media: false,
      } as any,
    });
  });

  it("renders children when service is enabled", () => {
    render(
      <PrivacyGate
        service="social_sharing"
        fallback={<div>Social Disabled Fallback</div>}
      >
        <div>Social Features Content</div>
      </PrivacyGate>,
    );

    expect(screen.getByText("Social Features Content")).toBeInTheDocument();
    expect(
      screen.queryByText("Social Disabled Fallback"),
    ).not.toBeInTheDocument();
  });

  it("renders fallback and hides children when service is disabled", () => {
    render(
      <PrivacyGate
        service="remote_media"
        fallback={<div>Remote Media Disabled Fallback</div>}
      >
        <div>Remote Screenshots Content</div>
      </PrivacyGate>,
    );

    expect(
      screen.getByText("Remote Media Disabled Fallback"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Remote Screenshots Content"),
    ).not.toBeInTheDocument();
  });

  it("renders null fallback when omitted and service is disabled", () => {
    const { container } = render(
      <PrivacyGate service="remote_media">
        <div>Remote Screenshots Content</div>
      </PrivacyGate>,
    );

    expect(
      screen.queryByText("Remote Screenshots Content"),
    ).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });
});
