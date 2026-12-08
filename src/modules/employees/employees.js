// Employee reporting uses the shared chain view.
export default function register(ctx) { ctx.viewEmployees = () => ctx.viewChain(true); }
