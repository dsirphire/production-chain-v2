// Analytics uses the shared overview reporting engine.
export default function register(ctx) { ctx.viewAnalytics = () => ctx.viewOverview(true); }
