// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://0a4f82c165ea40697252d02f9c94589a@o4512612139401216.ingest.us.sentry.io/4512612159979520",

  // Enable sending user PII (Personally Identifiable Information)
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

import posthog from "posthog-js";

// Token público de captura (phc_): solo permite enviar eventos, igual que el DSN de Sentry de arriba.
// Va fijo en el código a propósito: así no depende de ninguna variable de entorno y una clave
// personal (phx_) nunca puede terminar incrustada en el JavaScript del navegador.
const POSTHOG_PROJECT_TOKEN = "phc_ogqVXq5zPHbC55SeNNir4wJLCAUSJjD6VuLNz48SbkT3";

posthog.init(POSTHOG_PROJECT_TOKEN, {
  api_host: "/ingest",
  ui_host: "https://us.posthog.com",
  defaults: "2026-01-30",
  capture_exceptions: true,
  debug: process.env.NODE_ENV === "development",
});
