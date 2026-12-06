// Customer RPCs must carry a validated anonymous user's token, never the anon API key alone.
const ALLOWED = new Set(['start_customer_session','get_customer_menu','get_customer_orders','create_customer_order']);
const authRequired = () => Object.assign(new Error('CUSTOMER_AUTH_REQUIRED'), {code:'CUSTOMER_AUTH_REQUIRED'});
const authFailure = error => error?.status === 401 || error?.status === 403 || ['42501','PGRST301','PGRST302','PGRST303'].includes(error?.code);
export class CustomerSessionRpc {
  constructor({auth,rpc,userId,now=()=>Date.now()}) {
    this.auth=auth;this.rpc=rpc;this.userId=userId;this.now=now;this.renewing=null;
  }
  validate(session) {
    if (!session?.access_token || !session.user?.is_anonymous || session.user.id!==this.userId) throw authRequired();
    return session;
  }
  async renew() {
    if (!this.renewing) {
      this.renewing=(async()=>{
        const {data,error}=await this.auth.refreshSession();
        if (error) {
          if (error.name==='AuthRetryableFetchError' || error.status===0) throw error;
          throw authRequired();
        }
        return this.validate(data?.session);
      })().finally(()=>{this.renewing=null;});
    }
    return this.renewing;
  }
  async session() {
    const {data,error}=await this.auth.getSession();
    if (error) {
      if (error.name==='AuthRetryableFetchError' || error.status===0) throw error;
      return this.renew();
    }
    const session=data?.session;
    if (!session?.access_token || (Number.isFinite(session.expires_at) && session.expires_at*1000<=this.now()+30000)) return this.renew();
    return this.validate(session);
  }
  async call(name,args) {
    if (!ALLOWED.has(name)) throw new Error('CUSTOMER_RPC_NOT_ALLOWED');
    let session=await this.session();
    // setHeader is supported by pinned @supabase/postgrest-js 1.21.4.
    // The explicit bearer prevents SDK fallback to the public anon key on mobile.
    let result=await this.rpc(name,args).setHeader('Authorization',`Bearer ${session.access_token}`);
    if (authFailure(result?.error) || authFailure(result)) {
      session=await this.renew();
      // Exactly one retry, same user and identical arguments/idempotency key.
      result=await this.rpc(name,args).setHeader('Authorization',`Bearer ${session.access_token}`);
      if (authFailure(result?.error) || authFailure(result)) throw authRequired();
    }
    return result;
  }
}

export function customerErrorText(error) {
  const code=error?.message||'';
  const known={
    CUSTOMER_QR_INVALID:'QR inválido ou desativado. Consulte a equipe.',
    CUSTOMER_TABLE_LOCKED:'Esta sessão já pertence a outra mesa. Consulte a equipe.',
    CUSTOMER_SESSION_INVALID:'Sua sessão expirou ou a mesa foi encerrada. Leia novamente o QR da mesa para iniciar uma nova visita.',
    CUSTOMER_TABLE_UNAVAILABLE:'Mesa em fechamento. Consulte a equipe.',
    CUSTOMER_AUTH_REQUIRED:'Sua sessão de atendimento precisa ser revalidada. Toque em Revalidar sessão ou leia novamente o QR da mesa.',
    CUSTOMER_PRODUCT_UNAVAILABLE:'Um produto ficou indisponível. Consulte a equipe.',
    CUSTOMER_RATE_LIMIT:'Aguarde alguns segundos e confirme novamente.',
    CUSTOMER_ORDER_LIMIT:'Limite de pedidos desta sessão atingido. Consulte a equipe.',
    CUSTOMER_PRICE_CHANGED:'O preço mudou antes da confirmação. Nenhum pedido foi criado. Consulte a equipe.',
    CUSTOMER_ITEMS_INVALID:'Confira as quantidades e observações do carrinho.',
    CUSTOMER_REQUEST_INVALID:'Não foi possível validar este envio. Consulte a equipe.',
    CUSTOMER_IDEMPOTENCY_CONFLICT:'O envio anterior precisa ser conferido com a equipe.'
  };
  if (known[code]) return known[code];
  if (authFailure(error)) return known.CUSTOMER_AUTH_REQUIRED;
  if (['SecurityError','QuotaExceededError'].includes(error?.name)) return 'Este navegador não conseguiu salvar a confirmação do pedido. Abra o link no Safari ou Chrome e tente novamente.';
  if (error?.status===0 || error?.name==='AuthRetryableFetchError' || /failed to fetch|networkerror|load failed|network request failed/i.test(code)) return 'Não foi possível falar com o serviço de pedidos. Seu carrinho foi preservado; tente novamente. O mesmo envio não será duplicado.';
  return 'Não foi possível concluir o pedido. Seu carrinho foi preservado. Tente novamente ou consulte nossa equipe.';
}
