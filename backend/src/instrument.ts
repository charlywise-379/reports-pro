import * as Sentry from "@sentry/node"

Sentry.init({
  dsn: "https://f87ea883fd2c10dba743da2ec0c6ce97@o4512612139401216.ingest.us.sentry.io/4512612160176128",
  environment: process.env.NODE_ENV || "production",
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
})
