// Section module: core/actions
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.downloadChain = function downloadChain(name,data,type) { const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([data],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); };
  ctx.installActions = () => {
    document.addEventListener("click",async e=>{const b=e.target.closest("[data-delete-remark]");if(!b)return;if(!confirm("Permanently delete this message?"))return;try{await ctx.rpc("delete_chain_remark",{p_token:ctx.T(),p_id:Number(b.dataset.deleteRemark)});b.parentElement.remove();ctx.toast("Message deleted");}catch(err){ctx.toast(err.message);}});
  };
}
