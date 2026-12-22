import posthog from "posthog-js";

// PostHog analytics. Runs in the browser before the page becomes interactive.
// Without a project token (local development, by default) nothing is sent.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;

// Reset links carry a working password token in their address, and PostHog records addresses.
const isResetLink = window.location.pathname.startsWith("/reset-password");

if (token && !isResetLink) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    // Pins PostHog's default behaviour to this date; includes a pageview on each in-app navigation.
    defaults: "2026-08-30",
  });
}
